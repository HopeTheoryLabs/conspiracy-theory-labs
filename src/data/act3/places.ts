/**
 * Places where the record sits, not where a claim is true.
 * From act3-places.json: 47 places over 29 cases. phones-listening has no place.
 */
export type Place = {
  slug: string;
  label: string;
  where: string;
  lat: number;
  lon: number;
  why: string;
};

export const PLACES: Place[] = [
  { slug: 'giza-pyramids', label: 'Giza plateau', where: 'Egypt', lat: 29.9792, lon: 31.1342, why: 'The pyramids, the workers village and the cemetery.' },
  { slug: 'giza-pyramids', label: 'Wadi al-Jarf', where: 'Egypt, Red Sea coast', lat: 28.95, lon: 32.35, why: "Where Merer's log was found in 2013." },
  { slug: 'atlantis', label: 'Athens', where: 'Greece', lat: 37.9838, lon: 23.7275, why: "Plato's Timaeus and Critias, about 360 BCE." },
  { slug: 'atlantis', label: 'Thera (Santorini)', where: 'Greece', lat: 36.4, lon: 25.4, why: 'The eruption often offered as the real event behind the story.' },
  { slug: 'gobekli-tepe', label: 'Gobekli Tepe', where: 'Sanliurfa, Turkey', lat: 37.2233, lon: 38.9225, why: 'The site itself, dug from 1995.' },
  { slug: 'mohenjo-daro', label: 'Mohenjo-daro', where: 'Sindh, Pakistan', lat: 27.3294, lon: 68.1386, why: 'The ruins, and the excavated bodies the nuclear story rests on.' },
  { slug: 'the-flood', label: 'Nippur', where: 'Iraq', lat: 31.9897, lon: 45.2297, why: 'Tablets carrying the older flood story.' },
  { slug: 'the-flood', label: 'Cambridge', where: 'England', lat: 52.2053, lon: 0.1272, why: "Frazer's folklore collections, around 1900." },
  { slug: 'isa-in-india', label: 'Hemis Monastery', where: 'Ladakh, India', lat: 34.05, lon: 77.55, why: 'The monastery Notovitch said held the manuscript, 1894.' },
  { slug: 'isa-in-india', label: 'Srinagar', where: 'Kashmir', lat: 34.0837, lon: 74.7973, why: 'The Rozabal tomb, later attached to the same story.' },
  { slug: 'giant-skeletons', label: 'Cardiff', where: 'New York, USA', lat: 43.0006, lon: -76.13, why: 'The Cardiff Giant, carved and buried in 1869.' },
  { slug: 'giant-skeletons', label: 'Washington, D.C.', where: 'USA', lat: 38.9072, lon: -77.0369, why: 'The Smithsonian, named in the stories as the place the bones went.' },
  { slug: 'library-of-alexandria', label: 'Alexandria', where: 'Egypt', lat: 31.2001, lon: 29.9187, why: 'The library and the ancient accounts of its losses.' },
  { slug: 'baghdad-battery', label: 'Baghdad', where: 'Iraq', lat: 33.3152, lon: 44.3661, why: "Konig's catalogue of the jars, 1930s." },
  { slug: 'baghdad-battery', label: 'National Museum of Iraq', where: 'Baghdad', lat: 33.32, lon: 44.4, why: 'Where the jars were held.' },
  { slug: 'voynich-manuscript', label: 'Beinecke Library, Yale', where: 'New Haven, USA', lat: 41.3113, lon: -72.9264, why: 'Where the manuscript is kept.' },
  { slug: 'voynich-manuscript', label: 'Villa Mondragone', where: 'Frascati, Italy', lat: 41.8083, lon: 12.6792, why: 'Where Voynich bought it in 1912.' },
  { slug: 'jfk', label: 'Dealey Plaza', where: 'Dallas, USA', lat: 32.779, lon: -96.8083, why: '22 November 1963.' },
  { slug: 'jfk', label: 'National Archives', where: 'College Park, USA', lat: 38.99, lon: -76.95, why: 'Where the released files are held.' },
  { slug: 'wtc7', label: 'Ground Zero', where: 'New York, USA', lat: 40.7126, lon: -74.0114, why: 'The site, and the building itself.' },
  { slug: 'wtc7', label: 'NIST', where: 'Gaithersburg, USA', lat: 39.143, lon: -77.201, why: 'The 2008 report on the collapse.' },
  { slug: 'moon-landing', label: 'Cape Canaveral', where: 'Florida, USA', lat: 28.3922, lon: -80.6077, why: 'The launches.' },
  { slug: 'moon-landing', label: 'Johnson Space Center', where: 'Houston, USA', lat: 29.5586, lon: -95.0906, why: 'Mission control and the flight records.' },
  { slug: 'false-flags', label: 'Washington, D.C.', where: 'USA', lat: 38.9072, lon: -77.0369, why: 'Where Operation Northwoods was proposed in 1962.' },
  { slug: 'false-flags', label: 'National Archives', where: 'College Park, USA', lat: 38.99, lon: -76.95, why: 'Where the declassified documents sit.' },
  { slug: 'mkultra', label: 'Langley', where: 'Virginia, USA', lat: 38.9517, lon: -77.1467, why: 'The CIA, which ran the programme from 1953.' },
  { slug: 'mkultra', label: 'McGill University', where: 'Montreal, Canada', lat: 45.5048, lon: -73.5772, why: 'Where the Montreal experiments took place.' },
  { slug: 'tuskegee', label: 'Tuskegee', where: 'Alabama, USA', lat: 32.4302, lon: -85.7077, why: 'The study, 1932 to 1972.' },
  { slug: 'tuskegee', label: 'Guatemala City', where: 'Guatemala', lat: 14.6349, lon: -90.5069, why: 'The 1940s experiments that surfaced in 2010.' },
  { slug: 'chemtrails', label: 'Maxwell Air Force Base', where: 'Alabama, USA', lat: 32.3792, lon: -86.3091, why: 'The 1996 weather-modification paper that was misread.' },
  { slug: 'fluoride', label: 'Grand Rapids', where: 'Michigan, USA', lat: 42.9634, lon: -85.6681, why: 'The first city to fluoridate, 1945.' },
  { slug: 'bilderberg', label: 'Hotel de Bilderberg, Oosterbeek', where: 'Netherlands', lat: 51.985, lon: 5.838, why: 'The first meeting, 1954.' },
  { slug: 'rothschild', label: 'Frankfurt', where: 'Germany', lat: 50.1109, lon: 8.6821, why: "The family's first house, the Judengasse." },
  { slug: 'rothschild', label: 'London', where: 'England', lat: 51.5074, lon: -0.119, why: 'The bank that grew from the 19th century.' },
  { slug: 'vaccines-autism', label: 'Royal Free Hospital', where: 'London, England', lat: 51.5533, lon: -0.165, why: 'Where the 1998 paper was launched.' },
  { slug: 'covid-origin', label: 'Wuhan', where: 'China', lat: 30.5928, lon: 114.3055, why: 'The first known outbreak.' },
  { slug: 'covid-origin', label: 'Wuhan Institute of Virology', where: 'China', lat: 30.54, lon: 114.36, why: 'The lab at the centre of the leak claim.' },
  { slug: 'population-control', label: 'University College London', where: 'England', lat: 51.5246, lon: -0.134, why: "Galton's eugenics work, from 1883." },
  { slug: 'haarp', label: 'Gakona', where: 'Alaska, USA', lat: 62.3, lon: -145.3, why: 'The HAARP facility, built from 1993.' },
  { slug: 'mass-surveillance', label: 'Bluffdale', where: 'Utah, USA', lat: 40.456, lon: -111.89, why: 'The NSA data centre.' },
  { slug: 'mass-surveillance', label: 'Washington, D.C.', where: 'USA', lat: 38.9072, lon: -77.0369, why: 'Where the published documents were read out.' },
  { slug: 'cambridge-analytica', label: 'London', where: 'England', lat: 51.5074, lon: -0.1278, why: "The company's office." },
  { slug: 'cambridge-analytica', label: 'Cambridge', where: 'England', lat: 52.2053, lon: 0.1218, why: 'The Psychometrics Centre whose data was used.' },
  { slug: '5g', label: 'Birmingham', where: 'England', lat: 52.4862, lon: -1.8904, why: 'One of the masts attacked in 2020.' },
  { slug: 'simulation', label: 'Oxford', where: 'England', lat: 51.752, lon: -1.2577, why: "Bostrom's 2003 paper." },
  { slug: 'uap', label: 'The Pentagon', where: 'Washington, D.C., USA', lat: 38.8719, lon: -77.0563, why: 'The programme the 2017 story uncovered.' },
  { slug: 'uap', label: 'Off San Diego', where: 'California, USA', lat: 32.7157, lon: -117.1611, why: 'Where the Nimitz videos were recorded in 2004.' },
];

export const placesOf = (slug: string): Place[] => PLACES.filter((p) => p.slug === slug);
