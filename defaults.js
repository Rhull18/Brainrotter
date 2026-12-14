// Shared by the popup and the YouTube script.
// A limit value of 0 means "never ask".
const DEFAULT_SETTINGS = {
  enabled: true,
  limitMode: 'minutes',
  minutes: { value: 30, custom: false },
  videos: { value: 10, custom: false }
};
