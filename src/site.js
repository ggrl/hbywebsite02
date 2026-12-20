// Salon data that is not edited in the CMS. All values are fictional placeholders.
export const site = {
  name: 'Haarstyle by Yasemin',
  description:
    'Friseursalon in Musterstadt: Schnitte, Farbe und Pflege für Damen und Herren. Persönliche Beratung in entspannter Atmosphäre.',
  url: process.env.BASE_URL || 'http://localhost:3000',
  address: {
    street: 'Lindenallee 24',
    zip: '12345',
    city: 'Musterstadt',
    country: 'DE',
  },
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Lindenallee+24%2C+12345+Musterstadt',
  phone: { display: '0123 456 78 90', tel: '+491234567890' },
  email: 'hallo@haarstyle-yasemin.example',
  hours: [
    { days: 'Montag', time: 'geschlossen' },
    { days: 'Dienstag bis Freitag', time: '9:00 bis 18:30 Uhr' },
    { days: 'Samstag', time: '9:00 bis 14:00 Uhr' },
    { days: 'Sonntag', time: 'geschlossen' },
  ],
  // schema.org openingHoursSpecification, kept next to the readable hours above.
  openingHoursSpec: [
    { days: ['Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:30' },
    { days: ['Saturday'], opens: '09:00', closes: '14:00' },
  ],
  social: {
    instagram: 'https://www.instagram.com/',
    facebook: 'https://www.facebook.com/',
  },
};
