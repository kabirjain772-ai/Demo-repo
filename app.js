const form = document.querySelector('#search-form');
const input = document.querySelector('#location-input');
const button = document.querySelector('#search-button');
const statusLine = document.querySelector('#search-status');
const locationChoices = document.querySelector('#location-choices');
const placeName = document.querySelector('#place-name');
const placeMeta = document.querySelector('#place-meta');
const conditionLabel = document.querySelector('#condition-label');
const temperature = document.querySelector('#temperature');
const feelsLike = document.querySelector('#feels-like');
const iconContainer = document.querySelector('#main-weather-icon');
const forecastTrack = document.querySelector('#forecast-track');
const forecastDate = document.querySelector('#forecast-date');
const forecastNote = document.querySelector('#forecast-note');
const seasonLabel = document.querySelector('#season-label');
const riskGuidance = document.querySelector('#risk-guidance');
const riskStatusBadge = document.querySelector('#risk-status-badge');
const riskSource = document.querySelector('#risk-source');
const seasonHazards = document.querySelector('#season-hazards');
const weatherRiskBadge = document.querySelector('#weather-risk-badge');
const weatherRiskGuidance = document.querySelector('#weather-risk-guidance');
const weatherHazards = document.querySelector('#weather-hazards');
const weatherRiskSource = document.querySelector('#weather-risk-source');
const seasonTabs = Array.from(document.querySelectorAll('.season-tab'));
let activeLocation = null;

const transientHttpStatuses = new Set([408, 429, 502, 503, 504]);
const apiRetryDelays = [1000, 2000, 4000, 8000];

async function fetchWithRetry(resource, options) {
  for (let attempt = 0; attempt <= apiRetryDelays.length; attempt += 1) {
    try {
      const response = await fetch(resource, options);
      if (!transientHttpStatuses.has(response.status) || attempt === apiRetryDelays.length) return response;
    } catch (error) {
      if (!(error instanceof TypeError) || attempt === apiRetryDelays.length) {
        throw new Error('The weather service is temporarily unreachable. Please try again shortly.');
      }
    }

    statusLine.classList.remove('error');
    statusLine.textContent = 'Weather service is reconnecting. Retrying your search…';
    await new Promise((resolve) => window.setTimeout(resolve, apiRetryDelays[attempt]));
  }
}

const seasonNames = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn'
};

const indiaSeasonNames = {
  winter: 'Winter',
  spring: 'Pre-monsoon',
  summer: 'Monsoon',
  autumn: 'Post-monsoon'
};

const officialHazards = {
  coldWave: { name: 'Cold wave', source: 'https://ndma.gov.in/', note: 'NDMA winter safety guidance' },
  heatWave: { name: 'Heat wave', source: 'https://ndma.gov.in/hi/node/127', note: 'NDMA: heat waves occur in north-western India' },
  flood: { name: 'Floods', source: 'https://ndma.gov.in/hi/node/142', note: 'NDMA: seasonal flood guidance for India' },
  cyclone: { name: 'Cyclones', source: 'https://ndma.gov.in/hi/node/116', note: 'NDMA cyclone guidance; mainly relevant to coastal areas' },
  landslide: { name: 'Landslides', source: 'https://ndma.gov.in/hi/node/84', note: 'NDMA National Landslide Hazard Atlas' }
};

const northwestIndianStates = ['punjab', 'haryana', 'rajasthan', 'delhi', 'chandigarh'];
const coastalIndianStates = ['andhra pradesh', 'goa', 'gujarat', 'karnataka', 'kerala', 'maharashtra', 'odisha', 'tamil nadu', 'west bengal', 'andaman and nicobar islands', 'puducherry', 'lakshadweep', 'dadra and nagar haveli and daman and diu'];
const hillIndianStates = ['arunachal pradesh', 'himachal pradesh', 'jammu and kashmir', 'ladakh', 'sikkim', 'uttarakhand', 'meghalaya', 'nagaland', 'manipur', 'mizoram', 'tripura'];

const weatherDescriptions = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Foggy', 48: 'Icy fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Freezing drizzle', 57: 'Heavy freezing drizzle', 61: 'Light rain', 63: 'Rain',
  65: 'Heavy rain', 66: 'Freezing rain', 67: 'Heavy freezing rain', 71: 'Light snow',
  73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Passing showers', 81: 'Rain showers',
  82: 'Heavy showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm',
  96: 'Thunderstorm with hail', 99: 'Heavy thunderstorm'
};

const weatherIcons = {
  sun: '<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="6" stroke="currentColor" stroke-width="1.8"/><path d="M16 2.8v3m0 20.4v3M2.8 16h3m20.4 0h3M6.7 6.7l2.1 2.1m14.4 14.4 2.1 2.1m0-18.6-2.1 2.1M8.8 23.2l-2.1 2.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  partly: '<svg viewBox="0 0 32 32" fill="none"><circle cx="20.5" cy="10.5" r="5" stroke="currentColor" stroke-width="1.6"/><path d="M20.5 2v2m0 13v2m-8.5-8.5h2m13 0h2m-2.5-6-1.4 1.4m-9.2 9.2-1.4 1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M21.5 25H9a6 6 0 1 1 1.8-11.7A8.3 8.3 0 0 1 26 17.8a5.2 5.2 0 0 1-4.5 7.2Z" fill="#c9d8d0" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  cloud: '<svg viewBox="0 0 32 32" fill="none"><path d="M22 25H9.4a6.4 6.4 0 1 1 1.8-12.5A8.6 8.6 0 0 1 27 17.8 5.2 5.2 0 0 1 22 25Z" fill="#c9d8d0" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  rain: '<svg viewBox="0 0 32 32" fill="none"><path d="M21.5 20H9.6a5.8 5.8 0 1 1 1.7-11.3A7.7 7.7 0 0 1 26 13.4a4.7 4.7 0 0 1-4.5 6.6Z" fill="#c9d8d0" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="m12 23-1 3m7-3-1 3m7-3-1 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  snow: '<svg viewBox="0 0 32 32" fill="none"><path d="M21.5 19H9.6a5.8 5.8 0 1 1 1.7-11.3A7.7 7.7 0 0 1 26 12.4a4.7 4.7 0 0 1-4.5 6.6Z" fill="#c9d8d0" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 23v5m-2.2-1.2 4.4-2.6m0 2.6-4.4-2.6m11.2-1.2v5m-2.2-1.2 4.4-2.6m0 2.6-4.4-2.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  storm: '<svg viewBox="0 0 32 32" fill="none"><path d="M21.5 19H9.6a5.8 5.8 0 1 1 1.7-11.3A7.7 7.7 0 0 1 26 12.4a4.7 4.7 0 0 1-4.5 6.6Z" fill="#c9d8d0" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="m17 19-4 6h4l-1 5 5-7h-4l2-4" fill="#e7d79a" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/></svg>',
  fog: '<svg viewBox="0 0 32 32" fill="none"><path d="M22 16H9.4a5.4 5.4 0 1 1 1.8-10.5A7.5 7.5 0 0 1 26 10.8a4.5 4.5 0 0 1-4 5.2Z" fill="#c9d8d0" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 21h20M9 25h14M12 29h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
};

function getDescription(code) {
  return weatherDescriptions[code] || 'Conditions unavailable';
}

function isSnowCode(code) {
  return (code >= 71 && code <= 77) || code === 85 || code === 86;
}

function getIconKind(code) {
  if (code === 0 || code === 1) return 'sun';
  if (code === 2) return 'partly';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm';
  if (isSnowCode(code)) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  return 'cloud';
}

function getTheme(code, temperature, rainAmount) {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return [65, 67, 82].includes(code) || rainAmount >= 7.5 ? 'rain-heavy' : 'rain';
  }
  if (code >= 3 || code === 45 || code === 48) return 'cloudy';
  if (temperature >= 30) return 'hot';
  if (temperature <= 5) return 'cold';
  return 'clear';
}

function setIcon(element, code) {
  element.innerHTML = weatherIcons[getIconKind(code)];
}

function classifyPlace(location) {
  const feature = (location.feature_code || '').toUpperCase();

  if (['PCLI', 'PCLF', 'PCLS'].includes(feature)) return 'Country';
  if (feature === 'PCLD' || feature === 'TERR') return 'Territory';
  if (feature === 'ADM1') return location.country_code === 'IN' ? 'State' : 'State / region';
  if (feature === 'ISL') return 'Island';
  if (feature === 'ISLS') return 'Island group';
  if (feature === 'AIRP') return 'Airport';
  if (['MT', 'MTS', 'PK'].includes(feature)) return 'Natural place';
  if (['PRK', 'RES'].includes(feature)) return 'Park / reserve';
  if (feature === 'PPLC' || feature === 'PPLA') return 'City';
  if (['PPLA2', 'PPLA3', 'PPLA4'].includes(feature)) return 'Town';
  if (feature === 'PPLX') return 'Neighbourhood';
  if (feature === 'PPLS') return 'Settlement';
  if (feature.startsWith('PPL') && Number.isFinite(location.population)) {
    return location.population < 20000 ? 'Village' : 'City';
  }
  if (feature === 'LOC' || feature === 'LCTY') return 'Locality';
  return 'Place';
}

function placeLabel(location, kind) {
  if (kind === 'Country') return location.name;
  const parts = [location.admin1, location.country].filter((part, index, list) => part && list.indexOf(part) === index);
  return parts.length ? parts.join(', ') : (location.country || 'Local forecast');
}

function formatTemperature(value) {
  return `${Math.round(value)}°C`;
}

function formatHour(time) {
  const localHour = time.match(/T(\d{2}):(\d{2})/);
  if (!localHour) return time;
  const date = new Date(Date.UTC(2000, 0, 1, Number(localHour[1]), Number(localHour[2])));
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric', timeZone: 'UTC'
  }).format(date);
}

function formatDay(time) {
  const date = new Date(`${time.slice(0, 10)}T12:00:00Z`);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
  }).format(date);
}

function findCurrentHourIndex(times, currentTime) {
  let exactIndex = times.indexOf(currentTime);
  if (exactIndex >= 0) return exactIndex;

  const target = Date.parse(currentTime);
  if (!Number.isFinite(target)) return 0;
  let nearest = 0;
  let nearestDifference = Number.POSITIVE_INFINITY;
  times.forEach((time, index) => {
    const difference = Math.abs(Date.parse(time) - target);
    if (Number.isFinite(difference) && difference < nearestDifference) {
      nearest = index;
      nearestDifference = difference;
    }
  });
  return nearest;
}

function renderForecast(hourly, currentTime) {
  const start = findCurrentHourIndex(hourly.time, currentTime);
  const end = Math.min(start + 24, hourly.time.length);
  const fragment = document.createDocumentFragment();

  for (let index = start; index < end; index += 1) {
    const code = hourly.weather_code[index];
    const card = document.createElement('article');
    card.className = 'forecast-hour';
    const time = document.createElement('span');
    time.className = 'forecast-time';
    time.textContent = index === start ? 'Now' : formatHour(hourly.time[index]);
    const icon = document.createElement('span');
    icon.className = 'forecast-icon';
    icon.setAttribute('aria-hidden', 'true');
    setIcon(icon, code);
    const temp = document.createElement('strong');
    temp.className = 'forecast-temp';
    temp.textContent = formatTemperature(hourly.temperature_2m[index]);
    const summary = document.createElement('span');
    summary.className = 'forecast-summary';
    summary.textContent = getDescription(code);
    card.setAttribute('aria-label', `${time.textContent}: ${getDescription(code)}, ${temp.textContent}`);
    card.append(time, icon, temp, summary);
    fragment.append(card);
  }

  forecastTrack.replaceChildren(fragment);
  forecastDate.textContent = `${end - start} HOURLY FORECASTS`;
  forecastNote.textContent = `Local time · Hourly conditions for ${formatDay(hourly.time[start])} and the hours ahead.`;
}

function normalizeLocationName(name) {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function spellingDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0];
    previous[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const above = previous[rightIndex];
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
      );
      diagonal = above;
    }
  }
  return previous[right.length];
}

function spellingScore(query, candidate) {
  const normalizedQuery = normalizeLocationName(query);
  const normalizedCandidate = normalizeLocationName(candidate);
  if (!normalizedQuery || !normalizedCandidate) return 0;
  return 1 - spellingDistance(normalizedQuery, normalizedCandidate) / Math.max(normalizedQuery.length, normalizedCandidate.length);
}

function findClosestName(query, candidates, minimumScore = 0.78) {
  const ranked = candidates.map((name) => ({ name, score: spellingScore(query, name) }))
    .sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
  if (!ranked.length || ranked[0].score < minimumScore
    || (ranked[1] && ranked[0].score - ranked[1].score < 0.12)) return null;
  return ranked[0].name;
}

const countryAliases = {
  usa: { name: 'United States', code: 'US' },
  'u.s.a.': { name: 'United States', code: 'US' },
  'u s a': { name: 'United States', code: 'US' },
  'united states of america': { name: 'United States', code: 'US' },
  america: { name: 'United States', code: 'US' },
  uk: { name: 'United Kingdom', code: 'GB' },
  'u.k.': { name: 'United Kingdom', code: 'GB' },
  'u k': { name: 'United Kingdom', code: 'GB' },
  britain: { name: 'United Kingdom', code: 'GB' },
  'great britain': { name: 'United Kingdom', code: 'GB' },
  japan: { name: 'Japan', code: 'JP' }
};

const stateAliases = {
  'andaman and nicobar': 'andaman and nicobar islands',
  'andaman nicobar': 'andaman and nicobar islands',
  'andaman & nicobar': 'andaman and nicobar islands',
  andaman: 'andaman and nicobar islands'
};

const stateCapitals = {
  IN: {
    'andaman and nicobar islands': ['Port Blair'], 'andhra pradesh': ['Amaravati'],
    'arunachal pradesh': ['Itanagar'], assam: ['Dispur'], bihar: ['Patna'],
    chandigarh: ['Chandigarh'], chhattisgarh: ['Raipur'],
    'dadra and nagar haveli and daman and diu': ['Daman'], delhi: ['New Delhi'],
    goa: ['Panjim', 'Panaji'], gujarat: ['Gandhinagar'], haryana: ['Chandigarh'],
    'himachal pradesh': ['Shimla'], 'jammu and kashmir': ['Srinagar', 'Jammu'],
    jharkhand: ['Ranchi'], karnataka: ['Bengaluru', 'Bangalore'], kerala: ['Thiruvananthapuram'],
    ladakh: ['Leh'], lakshadweep: ['Kavaratti'], 'madhya pradesh': ['Bhopal'],
    maharashtra: ['Mumbai'], manipur: ['Imphal'], meghalaya: ['Shillong'],
    mizoram: ['Aizawl'], nagaland: ['Kohima'], odisha: ['Bhubaneswar'],
    puducherry: ['Puducherry'], punjab: ['Chandigarh'], rajasthan: ['Jaipur'],
    sikkim: ['Gangtok'], 'tamil nadu': ['Chennai'], telangana: ['Hyderabad'],
    tripura: ['Agartala'], 'uttar pradesh': ['Lucknow'], uttarakhand: ['Dehradun'],
    'west bengal': ['Kolkata']
  },
  US: {
    alabama: ['Montgomery'], alaska: ['Juneau'], arizona: ['Phoenix'], arkansas: ['Little Rock'],
    california: ['Sacramento'], colorado: ['Denver'], connecticut: ['Hartford'],
    delaware: ['Dover'], florida: ['Tallahassee'], georgia: ['Atlanta'], hawaii: ['Honolulu'],
    idaho: ['Boise'], illinois: ['Springfield'], indiana: ['Indianapolis'], iowa: ['Des Moines'],
    kansas: ['Topeka'], kentucky: ['Frankfort'], louisiana: ['Baton Rouge'], maine: ['Augusta'],
    maryland: ['Annapolis'], massachusetts: ['Boston'], michigan: ['Lansing'],
    minnesota: ['Saint Paul', 'St. Paul'], mississippi: ['Jackson'], missouri: ['Jefferson City'],
    montana: ['Helena'], nebraska: ['Lincoln'], nevada: ['Carson City'],
    'new hampshire': ['Concord'], 'new jersey': ['Trenton'], 'new mexico': ['Santa Fe'],
    'new york': ['Albany'], 'north carolina': ['Raleigh'], 'north dakota': ['Bismarck'],
    ohio: ['Columbus'], oklahoma: ['Oklahoma City'], oregon: ['Salem'],
    pennsylvania: ['Harrisburg'], 'rhode island': ['Providence'], 'south carolina': ['Columbia'],
    'south dakota': ['Pierre'], tennessee: ['Nashville'], texas: ['Austin'], utah: ['Salt Lake City'],
    vermont: ['Montpelier'], virginia: ['Richmond'], washington: ['Olympia'],
    'west virginia': ['Charleston'], wisconsin: ['Madison'], wyoming: ['Cheyenne']
  }
};

const countryCapitalOverrides = {
  BQ: ['Kralendijk'],
  TK: ['Atafu Village', 'Atafu']
};

const capitalDisplayNames = { Panjim: 'Panaji' };

const countriesWithoutSingleCapital = {
  AQ: 'Antarctica has no single national capital city.',
  BV: 'Bouvet Island is uninhabited and has no capital city.',
  HM: 'Heard Island and McDonald Islands are uninhabited and have no capital city.',
  UM: 'The United States Minor Outlying Islands have no single capital city.'
};

let countryCapitalsPromise;
const wikidataCapitalCache = new Map();

const continentExamples = {
  africa: 'Nigeria',
  antarctica: 'a research station',
  asia: 'Japan',
  europe: 'France',
  oceania: 'New Zealand',
  'north america': 'the United States',
  'south america': 'Brazil'
};

const kashmirAliases = new Set(['kashmir', 'j&k', 'jammu & kashmir', 'jammu and kashmir', 'jammu kashmir'].map(normalizeLocationName));

function locationSortOrder(location) {
  if (location.display_kind === 'Capital') return 0;
  return { Country: 0, Territory: 0, State: 1, 'State / region': 1, City: 2, Town: 2, Island: 2, 'Island group': 2, Village: 3 }[classifyPlace(location)] ?? 4;
}

function sortLocations(locations) {
  return locations.sort((left, right) => locationSortOrder(left) - locationSortOrder(right)
    || (right.population || 0) - (left.population || 0)
    || left.name.localeCompare(right.name));
}

async function fetchLocations(name, countryCode) {
  const url = new URL('/api/geocode', window.location.origin);
  const parameters = { name, count: '20', language: 'en', format: 'json' };
  if (countryCode) parameters.countryCode = countryCode;
  url.search = new URLSearchParams(parameters);
  const response = await fetchWithRetry(url);
  if (!response.ok) throw new Error('Location search is temporarily unavailable. Please try again.');
  const data = await response.json();
  return Array.isArray(data.results) ? data.results : [];
}

async function getCountryCapitals() {
  if (!countryCapitalsPromise) {
    countryCapitalsPromise = fetchWithRetry('/api/countries/capital')
      .then((response) => {
        if (!response.ok) throw new Error('Country capital data is temporarily unavailable. Please try again.');
        return response.json();
      })
      .then((data) => {
        if (data.error || !Array.isArray(data.data)) {
          throw new Error('Country capital data could not be read. Please try again.');
        }
        return data.data;
      })
      .catch((error) => {
        countryCapitalsPromise = null;
        throw error;
      });
  }
  return countryCapitalsPromise;
}

async function getCapitalLocation(capitalNames, countryCode, regionName, countryName) {
  for (const capitalName of capitalNames) {
    const candidates = await fetchLocations(capitalName, countryCode);
    const exact = candidates.filter((item) => normalizeLocationName(item.name) === normalizeLocationName(capitalName));
    const capital = exact.find((item) => item.feature_code === 'PPLC')
      || exact.find((item) => ['PPLA', 'PPLA2'].includes(item.feature_code))
      || exact[0];
    if (capital) {
      return {
        ...capital,
        display_name: `${regionName} capital — ${capitalDisplayNames[capital.name] || capital.name}`,
        display_kind: 'Capital'
      };
    }
  }
  throw new Error(`Couldn’t locate the capital of ${regionName}${countryName ? `, ${countryName}` : ''}. Try searching for a city or another place instead.`);
}

async function getCountryCapital(location) {
  const countryEntries = await getCountryCapitals();
  const entry = countryEntries.find((item) => item.iso2 === location.country_code);
  const capitalNames = entry?.capital?.trim()
    ? [entry.capital.trim()]
    : countryCapitalOverrides[location.country_code];
  if (!capitalNames) {
    const reason = countriesWithoutSingleCapital[location.country_code]
      || `We couldn’t verify a capital for ${location.name}.`;
    throw new Error(`${reason} Try searching for a city or another place instead.`);
  }
  return getCapitalLocation(capitalNames, location.country_code, location.name, location.name);
}

async function getCountryHint(name) {
  const normalizedName = normalizeLocationName(name);
  const alias = countryAliases[normalizedName];
  if (alias) return { name: alias.name, code: alias.code };
  if (normalizedName === 'india') return { name: 'India', code: 'IN' };
  const countries = await getCountryCapitals();
  const entry = countries.find((item) => normalizeLocationName(item.name) === normalizedName
    || item.iso2.toLocaleLowerCase() === normalizedName);
  return entry ? { name: entry.name.trim(), code: entry.iso2 } : null;
}

async function getWikidataStateCapital(regionName, countryHint, fallbackCountryCode) {
  const cacheKey = `${normalizeLocationName(regionName)}|${countryHint ? countryHint.code : fallbackCountryCode || ''}`;
  if (!wikidataCapitalCache.has(cacheKey)) {
    const request = (async () => {
      const searchUrl = new URL('/api/wikidata', window.location.origin);
      searchUrl.search = new URLSearchParams({
        action: 'wbsearchentities', search: regionName, language: 'en', format: 'json', type: 'item', limit: '10', origin: '*'
      });
      const searchResponse = await fetchWithRetry(searchUrl);
      if (!searchResponse.ok) throw new Error('Regional capital data is temporarily unavailable. Please try again.');
      const searchData = await searchResponse.json();
      const regionPattern = /state|province|territor|prefecture|department|governorate|oblast|autonomous|canton|constituent|emirate/i;
      let regions = (searchData.search || []).filter((item) => normalizeLocationName(item.label || '') === normalizeLocationName(regionName)
        && regionPattern.test(item.description || ''));
      if (!regions.length) {
        regions = (searchData.search || []).filter((item) => normalizeLocationName(item.label || '') === normalizeLocationName(regionName)
          && /region/i.test(item.description || ''));
      }
      if (countryHint) {
        const normalizedCountry = normalizeLocationName(countryHint.name);
        regions = regions.filter((item) => normalizeLocationName(item.description || '').includes(normalizedCountry));
      }
      if (!regions.length) return null;
      if (regions.length > 1) {
        const primaryRegionPattern = /^(state|province|territory|prefecture|department|governorate|oblast|autonomous region|canton|emirate) of\b/i;
        const primaryRegions = regions.filter((item) => primaryRegionPattern.test(item.description || ''));
        if (primaryRegions.length === 1) regions = primaryRegions;
      }
      if (regions.length > 1) throw new Error(`More than one region matches ${regionName}. Add its country to the search.`);

      const region = regions[0];
      const entityUrl = new URL('/api/wikidata', window.location.origin);
      entityUrl.search = new URLSearchParams({ action: 'wbgetentities', ids: region.id, props: 'claims', format: 'json', origin: '*' });
      const entityResponse = await fetchWithRetry(entityUrl);
      if (!entityResponse.ok) throw new Error('Regional capital data is temporarily unavailable. Please try again.');
      const entityData = await entityResponse.json();
      const capitalClaims = entityData.entities?.[region.id]?.claims?.P36 || [];
      const capitalClaim = capitalClaims.find((claim) => claim.rank === 'preferred')
        || capitalClaims.find((claim) => claim.rank === 'normal');
      const capitalId = capitalClaim?.mainsnak?.datavalue?.value?.id;
      if (!capitalId) return null;

      const labelUrl = new URL('/api/wikidata', window.location.origin);
      labelUrl.search = new URLSearchParams({ action: 'wbgetentities', ids: capitalId, props: 'labels', languages: 'en', format: 'json', origin: '*' });
      const labelResponse = await fetchWithRetry(labelUrl);
      if (!labelResponse.ok) throw new Error('Regional capital data is temporarily unavailable. Please try again.');
      const labelData = await labelResponse.json();
      const capitalName = labelData.entities?.[capitalId]?.labels?.en?.value;
      if (!capitalName) return null;

      let resolvedCountry = countryHint;
      const countries = await getCountryCapitals();
      const regionDescription = normalizeLocationName(region.description || '');
      if (!resolvedCountry && /territor/.test(regionDescription) && fallbackCountryCode) {
        const entry = countries.find((item) => item.iso2 === fallbackCountryCode);
        if (entry) resolvedCountry = { name: entry.name.trim(), code: entry.iso2 };
      }
      if (!resolvedCountry) {
        const entry = countries.find((item) => regionDescription.includes(normalizeLocationName(item.name.trim())));
        if (entry) resolvedCountry = { name: entry.name.trim(), code: entry.iso2 };
      }
      if (!resolvedCountry && fallbackCountryCode) {
        const entry = countries.find((item) => item.iso2 === fallbackCountryCode);
        if (entry) resolvedCountry = { name: entry.name.trim(), code: entry.iso2 };
      }
      if (!resolvedCountry) {
        const description = normalizeLocationName(region.description || '');
        const entry = countries.find((item) => description.includes(normalizeLocationName(item.name.trim())));
        if (entry) resolvedCountry = { name: entry.name.trim(), code: entry.iso2 };
      }
      if (!resolvedCountry) throw new Error(`Couldn’t identify the country for ${regionName}. Add a country to the search.`);
      return getCapitalLocation([capitalName, regionName], resolvedCountry.code, regionName, resolvedCountry.name);
    })();
    wikidataCapitalCache.set(cacheKey, request);
    request.catch(() => wikidataCapitalCache.delete(cacheKey));
  }
  return wikidataCapitalCache.get(cacheKey);
}

async function getKashmirLocation(searchTerm) {
  const results = await fetchLocations('Srinagar', 'IN');
  const srinagar = results.find((item) => item.name.toLocaleLowerCase() === 'srinagar'
    && normalizeLocationName(item.admin1 || '') === 'jammu and kashmir');
  if (!srinagar) throw new Error('Jammu and Kashmir could not be located right now. Please try searching Srinagar, India.');
  const query = normalizeLocationName(searchTerm.split(',')[0]);
  const isRegionAlias = query === 'kashmir';
  return [{
    ...srinagar,
    display_name: isRegionAlias ? `Kashmir — ${srinagar.name}` : `Jammu and Kashmir — ${srinagar.name}`,
    display_kind: isRegionAlias ? 'Region' : 'State'
  }];
}

async function getLocations(searchTerm) {
  const [placeName, ...regionHints] = searchTerm.split(',').map((part) => part.trim()).filter(Boolean);
  const query = normalizeLocationName(placeName || searchTerm);
  const continentExample = continentExamples[query];
  if (continentExample) {
    throw new Error(`${placeName || searchTerm} is a continent, not a single forecast location. Please specify a country, such as ${continentExample}.`);
  }

  const alias = countryAliases[query];
  if (alias) {
    const countries = await fetchLocations(alias.name, alias.code);
    const country = countries.find((item) => item.country_code === alias.code
      && normalizeLocationName(item.name) === normalizeLocationName(alias.name)
      && classifyPlace(item) === 'Country');
    if (!country) throw new Error(`Couldn’t find ${alias.name} right now. Please try again.`);
    return [await getCountryCapital(country)];
  }

  const isKashmirSearch = kashmirAliases.has(query)
    && query !== 'jammu and kashmir'
    && (!regionHints.length || regionHints.some((hint) => normalizeLocationName(hint) === 'india'));
  if (isKashmirSearch) return getKashmirLocation(searchTerm);

  let countryHint = null;
  if (regionHints.length) countryHint = await getCountryHint(regionHints[regionHints.length - 1]);
  const countryCode = countryHint?.code;
  const normalizedStateHint = query.replace(/\s+(state|province|territory)$/, '');
  const aliasedStateHint = stateAliases[normalizedStateHint] || normalizedStateHint;
  const availableStateNames = Object.entries(stateCapitals)
    .filter(([code]) => !countryCode || countryCode === code)
    .flatMap(([, entries]) => Object.keys(entries));
  const stateHint = availableStateNames.includes(aliasedStateHint)
    ? aliasedStateHint
    : findClosestName(aliasedStateHint, availableStateNames) || aliasedStateHint;
  const correctedStateName = stateHint.split(' ').map((word, index) => index && ['and', 'of', 'the'].includes(word)
    ? word
    : `${word.charAt(0).toLocaleUpperCase()}${word.slice(1)}`).join(' ');
  const stateDisplayName = stateHint === 'andaman and nicobar islands'
    ? 'Andaman and Nicobar Islands'
    : stateHint !== aliasedStateHint
      ? correctedStateName
      : placeName.replace(/\s+(state|province|territory)$/i, '');
  const explicitRegionSearch = stateHint !== query;
  const geocodeName = explicitRegionSearch ? stateHint : (placeName || searchTerm);
  const results = await fetchLocations(geocodeName, countryCode);
  const queryName = normalizeLocationName(geocodeName);
  const exactMatches = results.filter((item) => normalizeLocationName(item.name) === queryName);
  const exactCountry = exactMatches.find((item) => normalizeLocationName(item.country || '') === queryName
    && classifyPlace(item) === 'Country');
  if (exactCountry) return [await getCountryCapital(exactCountry)];

  const stateMatches = Object.entries(stateCapitals)
    .filter(([code, entries]) => (!countryCode || countryCode === code) && entries[stateHint]);
  if (stateMatches.length === 1) {
    const [stateCountry, stateEntries] = stateMatches[0];
    const stateCountryName = stateCountry === 'IN' ? 'India' : 'United States';
    const matchingState = await getCapitalLocation(stateEntries[stateHint], stateCountry, placeName, stateCountryName);
    const sameNamePlaces = await fetchLocations(placeName, stateCountry);
    const exactPlaces = sameNamePlaces.filter((item) => normalizeLocationName(item.name) === stateHint
      && (['PPLC', 'PPLA', 'ISL', 'ISLS'].includes(item.feature_code) || (item.population || 0) >= 100000));
    return exactPlaces.length ? [matchingState, ...sortLocations(exactPlaces)] : [matchingState];
  }

  const matchingRegions = exactMatches.filter((item) => ['ADM1', 'ADM2'].includes(item.feature_code));
  const exactAdminRegion = exactMatches.some((item) => normalizeLocationName(item.admin1 || '') === stateHint);
  const hasDirectPlaceMatch = exactMatches.some((item) => ['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPL', 'ISL', 'ISLS'].includes(item.feature_code));
  const shouldCheckCapital = explicitRegionSearch || matchingRegions.length > 0 || !results.length
    || (Boolean(countryHint) && !hasDirectPlaceMatch && exactAdminRegion)
    || (exactMatches.length > 3 && !hasDirectPlaceMatch);
  if (shouldCheckCapital) {
    const fallbackCountryCode = results.find((item) => item.country_code)?.country_code;
    const capitalLocation = await getWikidataStateCapital(stateDisplayName, countryHint, fallbackCountryCode);
    if (capitalLocation) return [capitalLocation];
    if (explicitRegionSearch || matchingRegions.length > 0) {
      throw new Error(`We couldn’t verify the capital of ${placeName}. Try searching for a city or another place instead.`);
    }
  }

  if (!results.length) {
    throw new Error('We couldn’t find that place. Check the spelling or try searching for a city, island, territory, or other named place.');
  }

  let matches = exactMatches.length ? exactMatches : results;
  if (regionHints.length) {
    const normalizedHints = regionHints.map(normalizeLocationName);
    const matchingPlaces = matches.filter((item) => {
      const region = normalizeLocationName([item.admin1, item.admin2, item.country].filter(Boolean).join(' '));
      return normalizedHints.every((hint) => region.includes(hint));
    });
    if (matchingPlaces.length) matches = matchingPlaces;
  }

  if (exactMatches.length) {
    const exactAdministrativeCities = matches.filter((item) => ['PPLC', 'PPLA'].includes(item.feature_code));
    if (exactAdministrativeCities.length === 1) return exactAdministrativeCities;
    const exactIslands = matches.filter((item) => item.feature_code === 'ISL');
    if (exactIslands.length === 1) return exactIslands;
    return sortLocations(matches);
  }
  const spellingMatches = matches.map((location) => ({ location, score: spellingScore(placeName || searchTerm, location.name) }))
    .sort((left, right) => right.score - left.score || locationSortOrder(left.location) - locationSortOrder(right.location)
      || (right.location.population || 0) - (left.location.population || 0));
  const nearestCandidates = spellingMatches.filter((match) => match.score === spellingMatches[0]?.score);
  const nearestAdministrativeCities = nearestCandidates.filter((match) => ['PPLC', 'PPLA'].includes(match.location.feature_code));
  if (spellingMatches[0]?.score >= 0.78 && nearestAdministrativeCities.length === 1) {
    return [nearestAdministrativeCities[0].location];
  }
  const nearestIslands = nearestCandidates.filter((match) => match.location.feature_code === 'ISL');
  if (spellingMatches[0]?.score >= 0.78 && nearestIslands.length === 1) return [nearestIslands[0].location];
  if (spellingMatches[0]?.score >= 0.78
    && (!spellingMatches[1] || spellingMatches[0].score - spellingMatches[1].score >= 0.12)) {
    return [spellingMatches[0].location];
  }
  return spellingMatches[0]?.score > 0
    ? spellingMatches.map((match) => match.location)
    : sortLocations(matches);
}

function renderLocationChoices(locations, searchTerm) {
  const fragment = document.createDocumentFragment();
  locations.forEach((location) => {
    const choice = document.createElement('button');
    choice.className = 'location-choice';
    choice.type = 'button';
    const name = document.createElement('span');
    name.className = 'location-choice-name';
    name.textContent = location.display_name || location.name;
    const region = document.createElement('span');
    region.className = 'location-choice-region';
    region.textContent = [location.display_kind || classifyPlace(location), location.admin2, location.admin1, location.country]
      .filter((part, index, list) => part && list.indexOf(part) === index).join(' · ');
    choice.setAttribute('aria-label', `Show weather for ${name.textContent}, ${region.textContent}`);
    choice.append(name, region);
    choice.addEventListener('click', () => loadForecast(location, searchTerm));
    fragment.append(choice);
  });
  locationChoices.replaceChildren(fragment);
  locationChoices.hidden = false;
}

async function getForecast(location) {
  const url = new URL('/api/forecast', window.location.origin);

  url.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,weather_code,precipitation_probability,precipitation,rain,showers,snowfall,wind_speed_10m',
    forecast_days: '2',
    timezone: 'auto',
    wind_speed_unit: 'kmh'
  });
  const response = await fetchWithRetry(url);
  if (!response.ok) throw new Error('We found the place, but its forecast couldn’t be loaded. Please try again.');
  return response.json();
}

function renderCurrent(location, forecast, searchTerm) {
  const current = forecast.current;
  const reportedCode = current.weather_code;
  const code = current.snowfall > 0 && !isSnowCode(reportedCode) ? 71 : reportedCode;
  const kind = location.display_kind || classifyPlace(location);
  const description = getDescription(code);
  const feels = formatTemperature(current.apparent_temperature);
  const precipitation = current.precipitation;
  const rainAmount = Math.max(current.rain || 0, current.showers || 0, code >= 51 && code <= 82 ? precipitation : 0);

  document.body.classList.remove('weather-mild', 'weather-clear', 'weather-cloudy', 'weather-rain', 'weather-rain-heavy', 'weather-snow', 'weather-storm', 'weather-hot', 'weather-cold');
  document.body.classList.add(`weather-${getTheme(code, current.temperature_2m, rainAmount)}`);
  placeName.textContent = location.display_name || location.name;
  placeMeta.replaceChildren();
  placeMeta.append(document.createTextNode(`${location.display_kind || kind} · ${placeLabel(location, kind)} · ${forecast.timezone}`));
  conditionLabel.textContent = description;
  temperature.textContent = String(Math.round(current.temperature_2m));
  feelsLike.textContent = `Feels like ${feels} right now.`;
  document.querySelector('#detail-feels').textContent = feels;
  document.querySelector('#detail-humidity').textContent = `${current.relative_humidity_2m}%`;
  document.querySelector('#detail-wind').textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  document.querySelector('#detail-rain').textContent = `${Math.round(precipitation)} mm`;
  document.querySelector('#updated-label').textContent = `LIVE · ${forecast.timezone_abbreviation || 'LOCAL TIME'}`;
  setIcon(iconContainer, code);
  iconContainer.classList.toggle('is-snowing', isSnowCode(code) || current.snowfall > 0);
  activeLocation = location;
  const season = getSeason(location, current.time);
  setSeasonLabels(location);
  renderSeasonalRisk(location, season);
}

function renderWeatherHazards(location, forecast) {
  const hourly = forecast.hourly;
  const start = findCurrentHourIndex(hourly.time, forecast.current.time);
  const end = Math.min(start + 24, hourly.time.length);
  const forecastCodes = hourly.weather_code.slice(start, end);
  const precipitation = hourly.precipitation.slice(start, end).reduce((total, value) => total + (value || 0), 0);
  const snowfall = hourly.snowfall.slice(start, end).reduce((total, value) => total + (value || 0), 0);
  const maxWind = Math.max(...hourly.wind_speed_10m.slice(start, end));
  const maxTemperature = Math.max(...hourly.temperature_2m.slice(start, end));
  const minTemperature = Math.min(...hourly.temperature_2m.slice(start, end));
  const hazards = [];
  const addHazard = (name, level, note) => hazards.push({ name, level, note });

  if (forecastCodes.some((code) => code >= 95)) addHazard('Thunderstorms', 'high', 'Thunderstorm conditions appear in the 24-hour forecast.');
  if (forecastCodes.some((code) => code === 66 || code === 67)) addHazard('Freezing rain', 'high', 'Freezing rain appears in the 24-hour forecast.');
  if (precipitation >= 50) addHazard('Heavy precipitation', 'high', `${precipitation.toFixed(1)} mm forecast over the next 24 hours.`);
  else if (precipitation >= 25) addHazard('Heavy precipitation', 'moderate', `${precipitation.toFixed(1)} mm forecast over the next 24 hours.`);
  if (snowfall >= 15) addHazard('Heavy snowfall', 'high', `${snowfall.toFixed(1)} cm forecast over the next 24 hours.`);
  else if (snowfall >= 5) addHazard('Snowfall', 'moderate', `${snowfall.toFixed(1)} cm forecast over the next 24 hours.`);
  if (maxWind >= 75) addHazard('Strong winds', 'high', `Forecast peak wind: ${Math.round(maxWind)} km/h.`);
  else if (maxWind >= 50) addHazard('Strong winds', 'moderate', `Forecast peak wind: ${Math.round(maxWind)} km/h.`);
  if (maxTemperature >= 40) addHazard('Extreme heat', 'high', `Forecast high: ${Math.round(maxTemperature)}°C.`);
  else if (maxTemperature >= 35) addHazard('High heat', 'moderate', `Forecast high: ${Math.round(maxTemperature)}°C.`);
  if (minTemperature <= -20) addHazard('Extreme cold', 'high', `Forecast low: ${Math.round(minTemperature)}°C.`);
  else if (minTemperature <= -10) addHazard('Severe cold', 'moderate', `Forecast low: ${Math.round(minTemperature)}°C.`);

  hazards.sort((left, right) => (right.level === 'high' ? 1 : 0) - (left.level === 'high' ? 1 : 0));
  const highestLevel = hazards.some((hazard) => hazard.level === 'high') ? 'high'
    : hazards.length ? 'moderate' : 'lower';
  weatherRiskBadge.dataset.level = highestLevel;
  weatherRiskBadge.textContent = highestLevel === 'high' ? 'ELEVATED WEATHER HAZARD SIGNALS'
    : highestLevel === 'moderate' ? 'WEATHER HAZARD SIGNALS'
      : 'NO MAJOR WEATHER HAZARD SIGNALS';
  weatherRiskGuidance.textContent = hazards.length
    ? `Forecast screening for ${location.display_name || location.name} over the next 24 hours. This is not a disaster probability, long-term risk rating, or official warning.`
    : `No major weather hazard triggers were detected for ${location.display_name || location.name} in the next 24 hours. This does not mean the location is disaster-free.`;

  const fragment = document.createDocumentFragment();
  hazards.slice(0, 2).forEach((hazard) => {
    const item = document.createElement('div');
    item.className = 'season-hazard-item';
    item.dataset.level = hazard.level;
    const name = document.createElement('strong');
    name.className = 'weather-hazard-name';
    name.textContent = hazard.name;
    const note = document.createElement('span');
    note.className = 'season-hazard-note';
    note.textContent = hazard.note;
    item.append(name, note);
    fragment.append(item);
  });
  weatherHazards.replaceChildren(fragment);
  weatherHazards.hidden = hazards.length === 0;
  weatherRiskSource.hidden = false;
}

function getSeason(location, localTime) {
  const month = Number(localTime.slice(5, 7));
  if (location.country_code === 'IN') {
    if ([12, 1, 2].includes(month)) return 'winter';
    if ([3, 4, 5].includes(month)) return 'spring';
    if ([6, 7, 8, 9].includes(month)) return 'summer';
    return 'autumn';
  }

  const southernHemisphere = location.latitude < 0;
  const seasonMonth = southernHemisphere ? ((month + 5) % 12) + 1 : month;
  if ([12, 1, 2].includes(seasonMonth)) return 'winter';
  if ([3, 4, 5].includes(seasonMonth)) return 'spring';
  if ([6, 7, 8].includes(seasonMonth)) return 'summer';
  return 'autumn';
}

function getSeasonName(location, season) {
  return location && location.country_code === 'IN'
    ? indiaSeasonNames[season]
    : seasonNames[season];
}

function setSeasonLabels(location) {
  seasonTabs.forEach((tab) => {
    const key = tab.dataset.season;
    tab.hidden = false;
    tab.textContent = getSeasonName(location, key);
  });
}

function getIndiaHazards(location, season) {
  const state = normalizeLocationName(location.admin1 || '');
  const hazards = [];
  const seasonalHazard = {
    winter: officialHazards.coldWave,
    spring: officialHazards.heatWave,
    summer: officialHazards.flood,
    autumn: coastalIndianStates.includes(state) ? officialHazards.cyclone : officialHazards.flood
  }[season];
  if (seasonalHazard) hazards.push(seasonalHazard);

  if (northwestIndianStates.includes(state)) {
    hazards.push(officialHazards.flood, officialHazards.heatWave);
  } else if (coastalIndianStates.includes(state)) {
    hazards.push(officialHazards.flood, officialHazards.cyclone);
  } else if (hillIndianStates.includes(state)) {
    hazards.push(officialHazards.landslide, officialHazards.flood);
  } else {
    hazards.push(officialHazards.flood, officialHazards.heatWave);
  }

  return hazards.filter((hazard, index, list) => list.findIndex((item) => item.name === hazard.name) === index).slice(0, 2);
}

function renderSeasonalRisk(location, season) {
  seasonTabs.forEach((tab) => {
    tab.setAttribute('aria-pressed', String(tab.dataset.season === season));
  });
  seasonHazards.replaceChildren();
  riskSource.hidden = true;

  if (!season) {
    seasonLabel.textContent = 'SEASONAL OUTLOOK';
    riskStatusBadge.dataset.level = 'unknown';
    riskStatusBadge.textContent = 'SEARCH FOR A PLACE';
    riskGuidance.textContent = 'Search for a place to see seasonal hazard guidance. This is a preparedness screening, not an emergency warning.';
    seasonHazards.hidden = true;
    return;
  }

  const displaySeason = getSeasonName(location, season);
  seasonLabel.textContent = `${displaySeason.toUpperCase()} OUTLOOK`;
  if (location && location.country_code === 'IN') {
    const hazards = getIndiaHazards(location, season);
    hazards.forEach((hazard) => {
      const card = document.createElement('a');
      card.className = 'season-hazard-tag';
      card.href = hazard.source;
      card.target = '_blank';
      card.rel = 'noreferrer';
      card.textContent = hazard.name;
      card.setAttribute('aria-label', `${hazard.name}: ${hazard.note}. Read the official NDMA source.`);
      const note = document.createElement('span');
      note.className = 'season-hazard-note';
      note.textContent = hazard.note;
      const item = document.createElement('div');
      item.className = 'season-hazard-item';
      item.append(card, note);
      seasonHazards.append(item);
    });
    seasonHazards.hidden = hazards.length === 0;
    riskStatusBadge.dataset.level = 'moderate';
    riskStatusBadge.textContent = 'YES — SEASONAL HAZARDS IDENTIFIED';
    const region = location.admin1 || 'India';
    if (northwestIndianStates.includes(normalizeLocationName(region))) {
      riskGuidance.textContent = `NDMA identifies heat waves in north-western India and publishes national flood guidance. These are relevant hazards to prepare for in ${region}, not a verified district-level risk rating.`;
    } else if (coastalIndianStates.includes(normalizeLocationName(region))) {
      riskGuidance.textContent = `NDMA publishes cyclone and flood preparedness guidance relevant to coastal parts of India. This is a regional screening, not a verified district-level risk rating for ${region}.`;
    } else if (hillIndianStates.includes(normalizeLocationName(region))) {
      riskGuidance.textContent = `NDMA publishes a National Landslide Hazard Atlas and flood guidance. Check the official maps to confirm local exposure in ${region}; this summary is not a district-level risk rating.`;
    } else {
      riskGuidance.textContent = `NDMA publishes national seasonal guidance for these hazards, but this summary does not confirm local exposure in ${region}. Check district-level official maps and warnings.`;
    }
    riskSource.hidden = false;
    riskSource.href = 'https://ndma.gov.in/';
    riskSource.textContent = 'National Disaster Management Authority (NDMA) ↗';
    return;
  }

  riskStatusBadge.dataset.level = 'unknown';
  riskStatusBadge.textContent = 'LOCAL PROFILE NOT VERIFIED';
  riskGuidance.textContent = location
    ? `We don't have a verified official local hazard profile for ${location.name}. That does not mean the place is hazard-free; check your local disaster authority.`
    : `Choose a place to view its ${displaySeason.toLowerCase()} guidance. This screening does not replace official alerts.`;
}

seasonTabs.forEach((tab) => {
  tab.addEventListener('click', () => renderSeasonalRisk(activeLocation, tab.dataset.season));
});

async function loadForecast(location, searchTerm) {
  locationChoices.hidden = true;
  button.disabled = true;
  button.querySelector('span:first-child').textContent = 'Loading…';
  statusLine.classList.remove('error');
  statusLine.textContent = `Loading weather for ${location.name}…`;
  weatherRiskBadge.dataset.level = 'unknown';
  weatherRiskBadge.textContent = 'CHECKING FORECAST';
  weatherRiskGuidance.textContent = `Loading the next-24-hour forecast for ${location.display_name || location.name}.`;
  weatherHazards.replaceChildren();
  weatherHazards.hidden = true;
  weatherRiskSource.hidden = true;

  try {
    const forecast = await getForecast(location);
    if (!forecast.current || !forecast.hourly || !forecast.hourly.time?.length) {
      throw new Error('The forecast service returned incomplete weather data. Please try again.');
    }
    renderCurrent(location, forecast, searchTerm);
    renderForecast(forecast.hourly, forecast.current.time);
    renderWeatherHazards(location, forecast);
    statusLine.textContent = `Showing live conditions for ${location.display_name || location.name}.`;
  } catch (error) {
    weatherRiskBadge.dataset.level = 'unknown';
    weatherRiskBadge.textContent = 'OUTLOOK UNAVAILABLE';
    weatherRiskGuidance.textContent = `The forecast for ${location.display_name || location.name} could not be loaded, so no weather-hazard screening is available.`;
    weatherHazards.replaceChildren();
    weatherHazards.hidden = true;
    weatherRiskSource.hidden = true;
    statusLine.textContent = error instanceof Error ? error.message : 'Something went wrong while loading the forecast. Please try again.';
    statusLine.classList.add('error');
  } finally {
    button.disabled = false;
    button.querySelector('span:first-child').textContent = 'Find weather';
  }
}

async function searchWeather(searchTerm) {
  const normalizedTerm = searchTerm.trim();
  if (!normalizedTerm) {
    statusLine.textContent = 'Enter a place to find its weather.';
    statusLine.classList.add('error');
    input.focus();
    return;
  }

  locationChoices.hidden = true;
  locationChoices.replaceChildren();
  button.disabled = true;
  button.querySelector('span:first-child').textContent = 'Finding…';
  statusLine.classList.remove('error');
  statusLine.textContent = `Looking up ${normalizedTerm}…`;

  try {
    const locations = await getLocations(normalizedTerm);
    if (locations.length > 1) {
      renderLocationChoices(locations, normalizedTerm);
      statusLine.textContent = `We found ${locations.length} matching places. Choose the one you mean.`;
      return;
    }
    await loadForecast(locations[0], normalizedTerm);
  } catch (error) {
    statusLine.textContent = error instanceof Error ? error.message : 'Something went wrong while searching. Please try again.';
    statusLine.classList.add('error');
  } finally {
    button.disabled = false;
    button.querySelector('span:first-child').textContent = 'Find weather';
  }
}

input.addEventListener('input', () => {
  locationChoices.hidden = true;
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  searchWeather(input.value);
});
