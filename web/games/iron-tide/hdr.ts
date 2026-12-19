import type { Output } from './post.ts';

// GPUTextureUsage flags, which TypeScript's DOM library doesn't declare.
const COPY_DST = 2,
  TEXTURE_BINDING = 4,
  RENDER_ATTACHMENT = 16;

// A WebGL canvas can't show anything brighter than white, but a WebGPU canvas with extended tone mapping can. Each frame is
// copied across to one laid over the WebGL canvas, which stays underneath, see-through, to take the pointer.
const unpackShader = `
@group(0) @binding(0) var frame: texture_2d<f32>;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let xy = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
  return vec4f(xy[i], 0, 1);
}

@fragment fn fragment(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let signal = textureLoad(frame, vec2i(pixel.xy), 0).rgb;
  return vec4f(signal * signal * 2.25, 1);
}
`;

/** Unpacks an 8-bit canvas, where post.ts squeezed the extended range under 1. */
function unpacker(device: GPUDevice) {
  const module = device.createShaderModule({ code: unpackShader });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vertex' },
    fragment: { module, entryPoint: 'fragment', targets: [{ format: 'rgba16float' }] },
  });
  let copy: GPUTexture | undefined, group: GPUBindGroup | undefined;
  return (source: HTMLCanvasElement, into: GPUTexture) => {
    if (!copy || copy.width !== source.width || copy.height !== source.height) {
      copy?.destroy();
      copy = device.createTexture({
        size: [source.width, source.height],
        format: 'rgba8unorm',
        usage: COPY_DST | RENDER_ATTACHMENT | TEXTURE_BINDING,
      });
      group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: copy.createView() }] });
    }
    device.queue.copyExternalImageToTexture({ source }, { texture: copy }, [source.width, source.height]);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: into.createView(), loadOp: 'clear', storeOp: 'store' }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group!);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
}

type Storage = { drawingBufferStorage?: (format: number, width: number, height: number) => void };

/** Shows `canvas` on an HDR display when one is in use and the browser can, and otherwise leaves it alone. */
export function hdr(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  const display = matchMedia('(dynamic-range: high)');
  const screen = document.createElement('canvas');
  screen.setAttribute('aria-hidden', 'true');
  screen.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;dynamic-range-limit:no-limit';
  let device: GPUDevice | undefined,
    context: GPUCanvasContext | null = null,
    unpack: ReturnType<typeof unpacker> | undefined,
    starting = false,
    failed = false,
    output: Output = 0;
  // Half floats in the WebGL canvas itself carry the range exactly, where the browser allows it.
  function store(float: boolean) {
    const storage = (gl as Storage).drawingBufferStorage;
    if (!storage || !gl.getExtension('EXT_color_buffer_float')) return false;
    storage.call(gl, float ? gl.RGBA16F : gl.RGBA8, gl.drawingBufferWidth, gl.drawingBufferHeight);
    return float && gl.getParameter(gl.RED_BITS) === 16;
  }
  function stop() {
    screen.remove();
    canvas.style.opacity = '';
    if (output === 1) store(false);
    output = 0;
  }
  function fail(error: unknown) {
    if (failed) return;
    failed = true;
    console.warn('Iron Tide is using SDR.', error);
    stop();
    context?.unconfigure();
    device?.destroy();
  }
  async function start() {
    if (!navigator.gpu) throw Error('WebGPU unavailable');
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw Error('No WebGPU adapter');
    const d = await adapter.requestDevice();
    d.lost.then(info => fail(info.message));
    d.addEventListener('uncapturederror', e => fail(e.error.message));
    context = screen.getContext('webgpu') as GPUCanvasContext | null;
    if (!context) throw Error('No WebGPU canvas');
    context.configure({
      device: d,
      format: 'rgba16float',
      colorSpace: 'srgb',
      toneMapping: { mode: 'extended' },
      alphaMode: 'opaque',
      usage: RENDER_ATTACHMENT | COPY_DST,
    });
    if (context.getConfiguration?.()?.toneMapping?.mode !== 'extended') throw Error('Extended range unavailable');
    device = d;
  }
  return {
    /** How the next frame should be written for the screen. HDR only comes on once `wanted`, and the display and browser can. */
    output(wanted: boolean): Output {
      if (!wanted || failed || !display.matches) {
        if (output) stop();
        return 0;
      }
      if (!device) {
        if (!starting) {
          starting = true;
          start()
            .catch(fail)
            .finally(() => (starting = false));
        }
        return 0;
      }
      if (!output || screen.width !== canvas.width || screen.height !== canvas.height) {
        try {
          screen.width = canvas.width;
          screen.height = canvas.height;
          output = store(true) ? 1 : 2;
        } catch (e) {
          fail(e);
          return 0;
        }
      }
      return output;
    },
    /** Call straight after drawing a frame written for HDR, before the browser takes the canvas. */
    present() {
      if (!output || !device || !context) return;
      try {
        const texture = context.getCurrentTexture();
        if (output === 1) device.queue.copyExternalImageToTexture({ source: canvas }, { texture }, [canvas.width, canvas.height]);
        else (unpack ??= unpacker(device))(canvas, texture);
        if (!screen.isConnected) {
          canvas.after(screen);
          canvas.style.opacity = '0';
        }
      } catch (e) {
        fail(e);
      }
    },
    dispose() {
      failed = true;
      stop();
      context?.unconfigure();
      device?.destroy();
    },
  };
}
