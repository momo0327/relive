/**
 * Sample trips for onboarding and the sign-in screen: photos bundled with the
 * app (from Unsplash, free licence), so these screens appear instantly.
 */
export const SAMPLE_TRIPS = [
  { name: 'Lisbon', photo: require('@/assets/images/onboarding/lisbon.jpg') },
  { name: 'Bali', photo: require('@/assets/images/onboarding/bali.jpg') },
  { name: 'Kyoto', photo: require('@/assets/images/onboarding/kyoto.jpg') },
  { name: 'Santorini', photo: require('@/assets/images/onboarding/santorini.jpg') },
  { name: 'Taipei', photo: require('@/assets/images/onboarding/nightmarket.jpg') },
  { name: 'Zermatt', photo: require('@/assets/images/onboarding/alps.jpg') },
  { name: 'Algarve', photo: require('@/assets/images/onboarding/beach.jpg') },
  { name: 'Dolomites', photo: require('@/assets/images/onboarding/hiking.jpg') },
  { name: 'Route 66', photo: require('@/assets/images/onboarding/roadtrip.jpg') },
] as const;
