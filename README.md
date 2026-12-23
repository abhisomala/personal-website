# Abhijit Somala | Portfolio

An interactive portfolio of my work in applied AI and machine learning. The site presents projects, research and engineering experience through a navigable visual map and individual case studies.

[Visit the portfolio](https://abhijit-somala.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/abhijitsomala)

## Experience

Explore the work map, search for relevant topics, follow connections between projects and open individual case studies. The interface includes responsive layouts, light and dark themes, keyboard navigation and reduced-motion support.

## Implementation

The production entry point in this repository is [prototypes/neighbors/index.html](prototypes/neighbors/index.html), mapped to the root URL by [vercel.json](vercel.json).

The site uses HTML, CSS and JavaScript without a frontend build step. The map engine, rendering, search, navigation, motion and case-study content are separated into modules under [prototypes/neighbors/](prototypes/neighbors/).

## Local preview

From the repository root:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/prototypes/neighbors/index.html](http://127.0.0.1:8000/prototypes/neighbors/index.html).

Earlier design explorations are preserved in [prototypes/](prototypes/). Recorded visual verification is available in [recordings/](recordings/).

## Deployment

The repository contains the Vercel routing configuration. Local preview does not require a deployment or credentials.
