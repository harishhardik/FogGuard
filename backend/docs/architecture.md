# Service boundaries and operations

## Runtime

Local Uvicorn imports app.main. SAM packages only app/ with its own requirements and uses handler.handler. Mangum converts HTTP API payload v2 events into ASGI calls. A lazily created AsyncClient survives warm Lambda invocations. Uvicorn closes it at shutdown. No database, VPC or cloud connection is needed for core analysis. Lambda has 768 MB and 28 seconds. The analysis bounds provider work to 21 seconds. Gateway and Lambda responses carry JSON with a raw body guard at 5 MB to leave room for the proxy envelope.

API Gateway handles deployed CORS and FastAPI handles local requests. Supply comma-separated exact origins in Origins and configure VITE_API_BASE_URL at frontend build time. CORS does not authenticate clients. Use API Gateway throttling, cost alerts, request limits, appropriate log retention and dedicated providers before accepting public traffic.

## Provider flow

1. Geocoding retrieves up to 30 matches, prioritizes Indian results within that set and returns up to eight.
2. OSRM receives longitude, latitude pairs with overview=full, geometries=geojson, steps=true and annotations=duration,distance. The road response is required. Demo server requests are spaced by at least 1.01 seconds per process. This cannot coordinate multiple workers or Lambda instances. Use the public endpoint only for light single-process noncommercial development.
3. The checkpoint engine constructs a UTC hour range covering the first departure through the last arrival. The weather service sends groups of up to 12 coordinates concurrently. Hourly variables are validated for units, timestamps, bounds and array lengths. Null visibility reduces duration coverage. Invalid provider schemas become 502.
4. Enable optional US AQI with ENABLE_AQI=1 or SAM EnableAqi=1. A concurrent Open-Meteo air quality request has a three-second deadline. Missing data leaves aqi null. It never changes fog scores.
5. Each candidate reuses the same in-memory forecast tables. The demo path reads a single packaged fixture and uses the same optimizer without HTTP.

## Reliability and privacy

HTTPX uses a three-second connect timeout and six-second operation timeout. Transient failures are retried twice with 250 and 500 ms backoff. Numeric Retry-After delays up to two seconds are honored. Longer or unrecognized delays stop retries. The API generates X-Request-ID and emits structured status, route template and elapsed time records. The app excludes raw queries and coordinates from these records. Disable server access logs and review platform logging separately. Public providers see submitted coordinates or search terms.

Per-process LRU entries use endpoint and sorted request parameters. Maximum 256 entries and 16 MB of raw payloads, skipping items above 4 MB. TTLs are 24 h for search, 6 h for road routes, 15 min for weather and 30 min for AQI. Expired records may remain resident until access, eviction or shutdown.

Optional DynamoDB sharing applies only to raw weather payloads under 380 KB. Configure CacheTable with an existing same-region table using a string partition key cache_key and TTL attribute expires_at in Unix seconds. The template grants only GetItem and PutItem for that table when set. Lambda supplies Boto3. To use it locally install boto3, configure region and credentials and set CACHE_TABLE. Leave it blank for offline development. Failures fall back to the provider or memory. Hashed keys do not anonymize location-bearing payloads. Restrict access and account for [asynchronous TTL removal](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html). No table is provisioned by this project.

