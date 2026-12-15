export const BUG = 'M7.5 6.5a2.5 2.5 0 0 1 5 0M6 8.5h8V12a4 4 0 0 1-8 0zM10 9v7M3 11h3M14 11h3M4 6.5l2 2M16 6.5l-2 2M4 16.5l2-2M16 16.5l-2-2';
export const EXPAND = 'M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5';
export const Icon = ({ d, off }: { d: string; off?: boolean }) => <svg class="icon" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={d} />{off && <path d="M3 3l14 14" />}</svg>;
