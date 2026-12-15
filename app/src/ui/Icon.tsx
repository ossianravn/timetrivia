const PATHS = {
  close: "M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5",
  soundOn: "M4.5 9.8 V14.2 H7.6 L12 18 V6 L7.6 9.8 Z M15.2 9.2 C16.6 10.8 16.6 13.2 15.2 14.8 M17.8 6.8 C20.6 9.7 20.6 14.3 17.8 17.2",
  soundOff: "M4.5 9.8 V14.2 H7.6 L12 18 V6 L7.6 9.8 Z M16 9.8 L20.4 14.2 M20.4 9.8 L16 14.2",
  settings: "M4 8 H12 M17 8 H20 M4 16 H7 M12 16 H20 M14.5 5.5 A2.5 2.5 0 1 1 14.5 10.5 A2.5 2.5 0 1 1 14.5 5.5 M9.5 13.5 A2.5 2.5 0 1 1 9.5 18.5 A2.5 2.5 0 1 1 9.5 13.5",
};

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
