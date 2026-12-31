# ResQRoute

ResQRoute is a student project with a Java Spring Boot backend and an HTML, CSS and JavaScript frontend.

**Live demo**: https://muhammadadeenzeb15.github.io/Res-Q-Route/?demo=1

The demo runs entirely in the browser, so it does not need the backend.

## Technologies
- Java 25, Spring Boot 3.4.2, Spring Data JPA, Maven
- HTML, CSS, JavaScript
- H2 in-memory database (demo profile) or MySQL (default setup)
- OpenStreetMap, with optional Google Maps

## Project structure
```
RESQROUTE/
├── backend/    Spring Boot application
└── frontend/   Web pages, styles and scripts
```

## Run locally

**1. Start the backend**
```
cd backend
mvn spring-boot:run "-Dspring-boot.run.profiles=demo"
```
It runs on port 8080. Demo data is erased when the backend stops.

**2. Connect the frontend**

In `frontend/js/config.js`, set:
```
API_BASE: 'http://localhost:8080/api',
```

**3. Open** `frontend/index.html` in your browser.
