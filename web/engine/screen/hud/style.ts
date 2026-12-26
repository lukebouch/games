/** Sets a custom property only if that changes it, as setting one costs a restyle. */
export const setVar = (e: HTMLElement, name: string, value: string) => {
  if (e.style.getPropertyValue(name) !== value) e.style.setProperty(name, value);
};
