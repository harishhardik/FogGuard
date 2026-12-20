# Hackathon demonstration · 2 minutes 45 seconds

Before recording, start Docker Desktop in Linux container mode. Run the SAM validation, build and local invoke commands from the README to warm the images. Run sam local start-api --port 3000 and leave its terminal visible. Use the README PowerShell calls in a second terminal. Regenerate the live event. Avoid displaying credentials.

### 0:00–0:20 · The journey

“A driver leaving Delhi before sunrise wants to reach Agra by 1 PM. A city forecast at departure misses what they will encounter two hours down the road. FogGuard estimates when the driver reaches each part of the route.”

### 0:20–0:45 · AWS integration

Show template.yaml, the HTTP API proxy and Python 3.12 function. Call /health and show SAM invoking handler.handler. “This is AWS SAM running the Lambda locally in Docker. Mangum translates API Gateway events into FastAPI requests.” If using an authorized deployment instead, show the deployed endpoint and corresponding CloudWatch request.

### 0:45–1:20 · Reproducible comparison

Call /journeys/demo. Show data_mode and run the following.

```powershell
$demo.candidates | Format-Table id,departure_time,arrival_time,feasible,minimum_visibility_m,risk_score
$demo.recommendation | ConvertTo-Json
```

“The road is from OSRM. Weather here is simulated so we can reproduce dense morning fog. At 6 AM the relative score is 93.28. The 10 AM option scores 14.61 and reaches Agra around 12:32 PM. Later departures that miss the deadline remain visible.”

### 1:20–1:55 · Live analysis

Use the README live POST and show the SAM terminal. “Now the API is using live forecasts. It retrieves the road, divides it by travel time and fetches hourly forecasts for all departure options in batches.” Show the actual returned status and coverage. If the provider fails, show the error and explicitly switch to the demo for the remaining walkthrough.

### 1:55–2:25 · Explain the decision

```powershell
$live.candidates[0].segments | Format-Table id,eta,forecast_time,visibility_m,risk_level
$live.recommendation | ConvertTo-Json
```

Point out how ETA differs from hourly forecast time. “Visibility drives the score. We account for the worst stretch as well as time spent in poor conditions. At least 90% of route time needs visibility data for a recommendation.”

### 2:25–2:45 · Close

Show warnings and the selected checkpoint. “A relative improvement can still involve severe fog. This tool compares forecasts and explains uncertainty. Drivers should check local advisories and actual conditions before travelling.”

