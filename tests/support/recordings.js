// The external responses the tests serve, recorded by scripts/record-fixtures.js.
// Each entry says which live URL it was recorded from and which page requests it answers.
const NEWS_QUERIES = ['Provo Utah', 'Utah news', 'US news today', 'technology news'];

const googleNewsUrl = q =>
  'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=en-US&gl=US&ceid=US:en';

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const RECORDINGS = [
  {
    file: 'open-meteo-forecast.json',
    contentType: 'application/json',
    recordFrom: 'https://api.open-meteo.com/v1/forecast'
      + '?latitude=40.2338&longitude=-111.6585'
      + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m'
      + '&daily=temperature_2m_max,temperature_2m_min,weather_code'
      + '&temperature_unit=fahrenheit&wind_speed_unit=mph'
      + '&timezone=America%2FDenver'
      + '&forecast_days=5',
    matches: u => u.host === 'api.open-meteo.com' && u.pathname === '/v1/forecast',
  },
  ...NEWS_QUERIES.map(q => ({
    file: `google-news-${slug(q)}.xml`,
    contentType: 'application/xml',
    recordFrom: googleNewsUrl(q),
    matches: u => u.host === 'news.google.com' && u.pathname === '/rss/search' && u.searchParams.get('q') === q,
  })),
  {
    file: 'official-joke-random.json',
    contentType: 'application/json',
    recordFrom: 'https://official-joke-api.appspot.com/jokes/random',
    matches: u => u.host === 'official-joke-api.appspot.com' && u.pathname === '/jokes/random',
  },
  {
    // The page asks for the day's word; one recorded entry answers for every word.
    file: 'dictionaryapi-ephemeral.json',
    contentType: 'application/json',
    recordFrom: 'https://api.dictionaryapi.dev/api/v2/entries/en/ephemeral',
    matches: u => u.host === 'api.dictionaryapi.dev' && u.pathname.startsWith('/api/v2/entries/en/'),
  },
  {
    file: 'chart.umd.min.js',
    contentType: 'application/javascript',
    recordFrom: 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js',
    matches: u => u.host === 'cdnjs.cloudflare.com' && u.pathname === '/ajax/libs/Chart.js/4.4.1/chart.umd.min.js',
  },
];

module.exports = { RECORDINGS };
