# Atmos weather

A responsive weather website for searching places around the world. It uses Open-Meteo's free geocoding and forecast APIs and requires no API key.

## Run locally

Install Node.js 20 or newer. From this folder, run `npm start`, then open `http://localhost:3000`. The Node.js server serves the website and provides same-origin API endpoints for weather forecasts, location lookup, and capital data. Weather and geocoding are provided by Open-Meteo; country-capital data by CountriesNow; and regional-capital data by Wikidata. No API key is required. Main page sections stay visible across weather themes, transient API/service errors are retried, and HTML, JavaScript, and CSS are revalidated so browsers pick up deployments promptly. Place searches can resolve a confidently close spelling to its nearest match; ambiguous results remain selectable. State/country capital data is checked against the supported regional list and the live country-capital dataset.

## Publish it on the web

1. Commit and push these website changes to the connected GitHub repository from Visual Studio's Git Changes or GitHub Desktop.
2. Sign in to [Render](https://render.com/) and choose **New → Blueprint**.
3. Connect the GitHub repository and deploy the `render.yaml` blueprint. Render builds and runs the Node.js backend and automatically redeploys when changes are pushed.
4. Open the public `https://...onrender.com` address Render assigns. For a custom domain, add it in Render and set the service's `SITE_URL` environment variable to the canonical HTTPS URL.
5. After the site is public, submit `https://YOUR-DOMAIN/sitemap.xml` in Google Search Console and Bing Webmaster Tools. The site also publishes `/robots.txt` and `/llms.txt` to help crawlers discover and understand it.

Hosting makes the site publicly reachable, but search engines and AI services control whether and when they index it; discovery cannot be guaranteed. Render's free service may take a little time to wake up after inactivity.

Place labels are inferred from the geocoder's feature code and population data; islands, island groups, territories, airports, parks, natural places, localities, and settlements are identified separately rather than labeled as cities. Searches for countries use capital data from CountriesNow. Indian and U.S. state/territory searches use mapped capitals; other state/province searches use Wikidata capital data when a region can be verified. If a search also matches a major city, both the city and state-capital forecast are offered. Other places are searched directly through Open-Meteo. Searches can include a region, such as `Rahon, Punjab`. Country aliases include USA, United States of America, UK, and Japan. Andaman and Nicobar can be searched with or without “Islands” and uses Port Blair as the representative forecast. Searching `Kashmir` uses Srinagar as a clearly labeled representative forecast. Indian states and union territories are available in alphabetical autocomplete order. Continent searches ask the visitor to specify a country.

The Node.js server exposes same-origin API routes for forecast, geocoding, country-capital data, and Wikidata, and serves `/robots.txt`, `/sitemap.xml`, and `/llms.txt` using the active deployment URL. Render deployment is configured by `render.yaml`; see **Publish it on the web** above.

Seasonal hazard guidance links directly to India's official National Disaster Management Authority (NDMA). The site shows a qualitative India seasonal-hazard screening and up to two relevant hazard topics, with scope notes and official references. It intentionally does not invent local disaster percentages or claim a district-level hazard-map rating. A separate worldwide next-24-hour weather-hazard screening checks forecast storms, precipitation, snowfall, wind, heat, and cold for the selected forecast point. Its green/yellow/red categories are screening signals, not probabilities, long-term disaster-proneness ratings, or official warnings; country-level forecasts do not represent every area in a country. The forecast comes from Open-Meteo, not a U.S.-only NOAA forecast. Follow local emergency-management authorities for official alerts and long-term risk information.
