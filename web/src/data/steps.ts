/**
 * How it works: three steps, each shown with two phone screens.
 * Screens live in public/how/. A `null` screen shows a placeholder until the
 * screenshot is added (drop the file in public/how/ and put its name here).
 */
export const steps = [
  {
    id: 'create',
    title: 'Create an event and invite your friends',
    description:
      'Pick a cover, set the dates, and send the group an invite link. Everyone shares one private camera roll.',
    screens: [
      { src: 'how/create-name.webp', alt: 'Naming a new event' },
      { src: 'how/create-1.webp', alt: 'Relive event list with photo covers' },
    ],
  },
  {
    id: 'capture',
    title: 'Capture the event. It stays sealed',
    description:
      'Take photos and short videos in Relive or add them from your library. Once you add a moment, it’s hidden from everyone, even you.',
    screens: [
      { src: 'how/capture-camera.webp', alt: 'The Relive camera' },
      { src: 'how/capture-2.webp', alt: 'The sealed event with time remaining until the reveal' },
    ],
  },
  {
    id: 'relive',
    title: 'Relive it together',
    description:
      'When the event ends, the whole gallery opens for everyone at once. Watch the recap and save your favourites to your iPhone.',
    screens: [
      { src: 'how/relive-replay.webp', alt: 'Replaying the event’s photos' },
      { src: 'how/relive-1.webp', alt: 'The unlocked shared gallery with photos and videos' },
    ],
  },
] as const
