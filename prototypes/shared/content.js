// Single source of truth for every prototype. Plain data, no presentation.
// Generated from the content workstream (facts + copy), reconciled against Abhijit's Notion "Website" workspace
// (00. Source of Truth), the résumé and the public repos, with Abhijit's decisions of 2026-12-20 applied.
// Provenance lives in the content staging area, not in this served file. Never name the stealth startup. No phone number.

export const awards = [
  {
    "id": "stem-c",
    "name": "STEM+C Competition Grant",
    "role": "Founder & Author",
    "text": "Passed permanent Virginia legislation distributing $1.7M+ and expanding access to 37,976 students.",
    "see": "leadership:stem-c"
  },
  {
    "id": "eagle-scout",
    "name": "Eagle Scout",
    "text": "Attained the highest rank in scouting."
  },
  {
    "id": "gdg",
    "name": "GDG on Campus Solution Challenge 2026 (North America)",
    "text": "Top 3 winner across North America for OpenSight, with an all-expenses-paid trip to Google's NYC office."
  },
  {
    "id": "congressional-app-challenge",
    "name": "2023 Congressional App Challenge, Virginia's First District",
    "text": "Winner for patriotPerks, a veteran benefits app.",
    "date": "2023",
    "teamSize": 4,
    "links": {
      "site": "https://patriotperks.app",
      "announcement": "https://www.congressionalappchallenge.us/?p=7988"
    }
  },
  {
    "id": "mlsa",
    "name": "Microsoft Learn Student Ambassador",
    "text": "Student ambassador in Microsoft's Learn program."
  },
  {
    "id": "notion-ambassador",
    "name": "Notion Campus Ambassador, Cornell",
    "text": "Campus ambassador for Notion at Cornell."
  }
];

export const contact = {
  "email": "somala.abhi@gmail.com",
  "github": "https://github.com/abhisomala",
  "linkedin": "https://www.linkedin.com/in/abhijitsomala",
  "site": "https://abhijit-somala.vercel.app",
  "source": "https://github.com/abhisomala/personal-website",
  "resume": null,
  "resumeReady": false
};

export const education = [
  {
    "id": "cornell",
    "school": "Cornell University",
    "place": "Ithaca, NY",
    "degree": "B.S. Operations Research and Engineering (ORIE), Cornell Engineering",
    "standing": "Junior",
    "graduation": "Expected May 2029",
    "note": "Transferred from Virginia Tech (Computer Engineering)."
  }
];

export const experience = [
  {
    "id": "comsail",
    "current": true,
    "role": "Machine Learning Research Assistant",
    "org": "CoMSAIL Lab, Cornell",
    "orgNote": "Prof. Jian-Xun Wang",
    "dates": "Sep 2026–present",
    "start": "2026-09",
    "end": null,
    "location": "Ithaca, NY",
    "text": "A 3D diffusion model that builds large turbulence simulations by stitching 64³ chunks, with seam error cut from 74x to 1.07x real data.",
    "metric": {
      "label": "Seam error vs real data",
      "from": "74x",
      "to": "1.07x",
      "extra": "across 64 test volumes"
    },
    "bullets": [
      "Cut seam errors between generated 3D chunks from 74x down to 1.07x real data across 64 test volumes",
      "Built a 3D diffusion model that generates large turbulence simulations by stitching together smaller 64³ chunks",
      "Validated results with 3 physics-based accuracy tests and ran 20+ experiments on NERSC's supercomputer via Slurm",
      "Found a training methodology that removes seams but costs ~15% accuracy at large scale"
    ]
  },
  {
    "id": "stealth-edtech",
    "current": true,
    "role": "Founding Engineer",
    "org": "Stealth EdTech startup",
    "orgNote": "AI-powered Canvas course management tool",
    "dates": "May 2026–present",
    "start": "2026-05",
    "end": null,
    "text": "Full-stack work on magic-link auth, Microsoft Graph and OneDrive, Google Drive, Docs and Slides APIs, and multi-course support.",
    "metric": {
      "label": "Pipeline latency",
      "from": "900ms",
      "to": "500ms"
    },
    "bullets": [
      "Cut backend pipeline latency from 900ms to 500ms",
      "Full-stack work including magic-link authentication, Microsoft Graph/OneDrive integration, Google Drive/Docs/Slides APIs, and multi-course support"
    ]
  },
  {
    "id": "rebase",
    "current": true,
    "role": "ML Engineering Intern / Forward Deployed Engineer",
    "org": "Rebase Labs",
    "dates": "May 2026–present",
    "start": "2026-05",
    "end": null,
    "text": "Building an AI spend intelligence product for professional services firms."
  },
  {
    "id": "armada",
    "current": true,
    "role": "Builder",
    "org": "Armada",
    "orgNote": "Cornell's YC-backed founder community",
    "dates": "Sep 2026–present",
    "start": "2026-09",
    "end": null,
    "location": "Ithaca, NY",
    "text": "Build and ship projects alongside a selective group of student founders.",
    "bullets": [
      "Build and ship projects alongside a selective group of student founders, with regular exposure to operators and investors"
    ]
  },
  {
    "id": "vt-nlp",
    "role": "Applied ML Engineering Lead",
    "org": "Virginia Tech NLP Research Lab",
    "orgNote": "Dr. David Gray",
    "dates": "Dec 2025–May 2026",
    "start": "2025-12",
    "end": "2026-05",
    "location": "Blacksburg, VA",
    "earlier": {
      "role": "Machine Learning Developer",
      "dates": "Aug 2025–Dec 2025",
      "start": "2025-08",
      "end": "2025-12"
    },
    "text": "Led a 10-person team, no baseline.",
    "metric": {
      "label": "MAP gain",
      "value": "40%+",
      "extra": "serving 45k users"
    },
    "bullets": [
      "Led a 10-person ML team building a recommendation pipeline from zero, with no baseline, no ground truth, no prior signal",
      "Redesigned the recommendation pipeline from scratch, achieving 40%+ MAP improvement with no existing baseline",
      "Standardized ML toolchain and workflows across the 10-person team, cutting cross-component integration time by 30%+",
      "Shipped clustering, sentiment, visualization, and LLM inference pipelines on Databricks, all in production, serving 45,000 users"
    ],
    "earlierBullets": [
      "Built an unsupervised theme extraction pipeline (UMAP + HDBSCAN clustering) on unlabeled data, no ground truth",
      "Engineered PyTorch feature pipelines for downstream recommendation models, cutting inference latency by 250ms"
    ],
    "note": "Role ended May 2026 on transfer to Cornell."
  },
  {
    "id": "nomic",
    "role": "AI Data Engineering Intern",
    "org": "Nomic AI",
    "dates": "May 2024–Aug 2024",
    "start": "2024-05",
    "end": "2024-08",
    "location": "New York, NY",
    "text": "Embedding visualization infrastructure for 250k+ monthly users, plus ETL for text, image and embedding data.",
    "metric": {
      "label": "Monthly users",
      "value": "250k+"
    },
    "bullets": [
      "Engineered embedding visualization and analytics infrastructure powering high-dimensional model insights for 250,000+ monthly active users",
      "Built ETL pipelines transforming raw multimodal inputs (text, image, embeddings) into analytics-ready data models",
      "Processed large-scale datasets with Hugging Face Transformers for training-time and production inference pipelines",
      "Integrated ML inference serving millions of records, and diagnosed and resolved 8 throughput bottlenecks in production"
    ]
  }
];

export const leadership = [
  {
    "id": "stem-c",
    "role": "Founder & Author",
    "name": "STEM+C Competition Grant",
    "place": "Richmond, VA",
    "dates": "Sep 2021–Mar 2024",
    "start": "2021-09",
    "end": "2024-03",
    "text": "Passed permanent Virginia legislation distributing $1.7M+ and expanding access to 37,976 students.",
    "metric": {
      "label": "Distributed",
      "value": "$1.7M+",
      "extra": "37,976 students"
    },
    "bullets": [
      "Met with 100+ legislators across 107 advocacy meetings in a single legislative session",
      "Enabled a 550% increase in FLL teams across 72% of elementary and 75% of middle schools in Henrico County Public Schools"
    ]
  },
  {
    "id": "vsas",
    "role": "Founding Director",
    "name": "Virginia STEM Advocacy Seminar (VSAS)",
    "place": "Richmond, VA",
    "dates": "Sep 2023–Aug 2025",
    "start": "2023-09",
    "end": "2025-08",
    "text": "Founded a statewide student advocacy conference that passed 4 STEM education bills and grew attendance from 40 to 88 students.",
    "metric": {
      "label": "STEM bills passed",
      "value": "4",
      "extra": "attendance 40 to 88"
    },
    "bullets": [
      "Organized an advocacy event across 8 robotics teams, enabling 107 one-on-one legislator meetings in one session",
      "Hosted \"Breakfast with Robots,\" engaging legislators from 30+ offices with live student demos"
    ]
  }
];

export const person = {
  "name": "Abhijit Somala",
  "short": "Abhi",
  "role": "ML researcher and founding engineer",
  "org": "Cornell University",
  "based": "Ithaca, NY and Richmond, VA",
  "line": "I build ML for the people existing tools leave out, and I report how well it works, limits included.",
  "standing": "Junior",
  "degree": "B.S. Operations Research and Engineering (ORIE), Cornell Engineering",
  "graduation": "May 2029",
  "transferredFrom": "Virginia Tech (Computer Engineering)",
  "photo": null,
  "summary": "I've worked across the ML stack, from unsupervised clustering on data with no labels to inference pipelines running in production for tens of thousands of users. Right now I'm a founding engineer at a stealth EdTech startup, an ML engineering intern at Rebase Labs, and an ML research assistant in Cornell's CoMSAIL Lab. Before that I led applied ML at Virginia Tech's NLP Research Lab and built embedding visualization infrastructure at Nomic AI.",
  "notes": [
    "Junior at Cornell studying Operations Research and Engineering, founding engineer at a stealth EdTech startup, ML research assistant in the CoMSAIL Lab.",
    "I build multi-agent systems, NLP pipelines, and ML infra that ships to production."
  ]
};

export const projects = [
  {
    "id": "opensight",
    "name": "OpenSight",
    "tier": "Flagship",
    "tag": "Top 3 · North America",
    "oneLine": "A real-time multi-agent voice assistant that replaces screen readers with active task execution for blind and low-vision users.",
    "why": "We built it because screen readers describe a page, they don't act on it.",
    "facts": [
      "Top 3 winner across North America in the GDG on Campus Solution Challenge 2026, with an all-expenses-paid trip to Google's NYC office.",
      "Multi-step web task in under 60s.",
      "An omega-3 supplement search on Amazon took about 10 minutes with a screen reader and no prior training, and under 60 seconds with OpenSight.",
      "All 20 participants completed the four-step task without assistance, tested with simulated visual impairment methodology. Structured trials with blind and low-vision participants are the next phase.",
      "Problem validated with the Blind Institute of Technology, now an advisory organization, and the Virginia Department for the Blind and Vision Impaired."
    ],
    "stack": [
      "FastAPI",
      "WebSockets",
      "Gemini on Vertex AI",
      "Deepgram",
      "Google Cloud TTS",
      "Playwright",
      "Cloud Run"
    ],
    "pipeline": [
      "Speech in",
      "Router",
      "Agent",
      "Speech out"
    ],
    "pipelineDetail": [
      {
        "stage": "Speech in",
        "tech": "Deepgram Nova-2 STT (desktop), on-device STT (Android)"
      },
      {
        "stage": "Router",
        "tech": "FastAPI WebSocket backend on Cloud Run, Gemini 3.5 Flash on Vertex AI classifies intent"
      },
      {
        "stage": "Agent",
        "tech": "one of 4 agents: Shopping (Playwright on Amazon), Research (Google Scholar via SerpAPI), Calendar (Google Calendar API), General (Google Custom Search + Gemini)"
      },
      {
        "stage": "Speech out",
        "tech": "Google Cloud Text-to-Speech (desktop), on-device TTS (Android)"
      }
    ],
    "reasoningSteps": [
      "Classify intent",
      "Extract constraints",
      "Route to agent",
      "Execute task",
      "Generate response"
    ],
    "agents": [
      "Shopping",
      "Research",
      "Calendar",
      "General"
    ],
    "feature": "Cross-agent memory: context from a research query carries into a follow-up shopping search (\"find me a supplement for that\").",
    "dates": "Mar 2026–Jun 2026",
    "start": "2026-03",
    "end": "2026-06",
    "location": "Blacksburg, VA",
    "team": [
      "Dhruv Mulajkar",
      "Nico Parong"
    ],
    "teamSize": 3,
    "license": "MIT",
    "url": "https://github.com/abhisomala/OpenSight_GDGChallenge_2026",
    "links": {
      "repo": "https://github.com/abhisomala/OpenSight_GDGChallenge_2026",
      "demo": "https://youtu.be/mI7sG241MZM"
    }
  },
  {
    "id": "serenade",
    "name": "Seren[ad]e",
    "tier": "Hackathon",
    "tag": "HackHarvard · Oct 2026",
    "oneLine": "Audio ads that end a song instead of interrupting it, with backing music generated from the song itself.",
    "facts": [
      "Built at HackHarvard with a 3-person team.",
      "Input is a song plus a provided ad voice track. Output is one audio file, with backing music built from the song.",
      "A context layer (Chalk) picks the ad from the listener's situation and Spotify data, for example a sports ad while running, and passes it to the pipeline as a parameter.",
      "I owned the \"Droid loop\" slice of the pipeline, built on Factory Droid."
    ],
    "stack": [
      "Factory Droid",
      "Chalk",
      "Spotify data"
    ],
    "pipeline": [
      "Listener context",
      "Ad selection (Chalk)",
      "Droid pipeline",
      "Mixed audio out"
    ],
    "dates": "Oct 2026",
    "start": "2026-10",
    "end": "2026-10",
    "teamSize": 3,
    "url": null,
    "links": {}
  },
  {
    "id": "wildfire",
    "name": "Wildfire",
    "tier": "Secondary",
    "tag": "100K+ NASA points",
    "oneLine": "Wildfire spread prediction.",
    "facts": [
      "A deep learning pipeline in TensorFlow/Keras trained on 100K+ NASA environmental datapoints from VIIRS and MODIS.",
      "Containerized with Kubernetes and Helm.",
      "Presented at local, state, and international competitions."
    ],
    "stack": [
      "TensorFlow",
      "Keras",
      "NASA VIIRS",
      "NASA MODIS",
      "Python",
      "Pandas",
      "NumPy",
      "SQL",
      "Kubernetes",
      "Helm"
    ],
    "dates": "Sep 2023–Jul 2024",
    "start": "2023-09",
    "end": "2024-07",
    "location": "Richmond, VA",
    "url": null,
    "links": {}
  },
  {
    "id": "algae",
    "name": "Algae Bloom",
    "tier": "Research",
    "tag": "Cross-state AUC 0.58–0.64",
    "oneLine": "Harmful algal bloom detection from satellite multispectral imagery, trained on measured cyanotoxin data.",
    "facts": [
      "Labels come from lab-measured microcystin concentrations (EPA/USGS Water Quality Portal), imagery from NASA MODIS.",
      "In-sample cross-validation looked like a working detector: ROC-AUC 0.761. It was inflated, because folds shared the same states.",
      "On entirely new states the model had never seen, ROC-AUC fell to 0.512, chance level.",
      "The honest transferable signal is cross-state AUC 0.58–0.64, and no modeling change moved it.",
      "The binding constraint is sensor resolution: MODIS 500 m pixels are mostly mixed land and water over small lakes."
    ],
    "metrics": [
      {
        "label": "In-sample CV ROC-AUC",
        "value": "0.761",
        "verdict": "inflated"
      },
      {
        "label": "Untouched-holdout ROC-AUC (new states)",
        "value": "0.512",
        "verdict": "chance level"
      },
      {
        "label": "Cross-state AUC",
        "value": "0.58–0.64",
        "verdict": "modest, above chance"
      }
    ],
    "method": {
      "label": "Bloom = microcystin >= 8 µg/L (U.S. EPA 2019 recreational criterion)",
      "imagery": "NASA MODIS MOD09A1, 500 m",
      "validation": "Station-grouped 5-fold CV, then an untouched MI + MO holdout scored once",
      "holdoutCI": "0.512, 95% CI [0.445, 0.587]",
      "gap": "81% of bloom events in the dataset are on waterbodies NOAA's CyAN product cannot reliably resolve"
    },
    "status": "Research pipeline with an honest negative result. Not a deployable detector.",
    "stack": [
      "NASA MODIS",
      "EPA/USGS Water Quality Portal",
      "Leakage-audited cross-validation"
    ],
    "url": "https://github.com/abhisomala/capstone",
    "links": {
      "repo": "https://github.com/abhisomala/capstone"
    }
  }
];

export const skills = {
  "ML / Data": [
    "PyTorch",
    "TensorFlow",
    "scikit-learn",
    "UMAP",
    "HDBSCAN"
  ],
  "LLM / Agents": [
    "Gemini on Vertex AI",
    "Deepgram",
    "Google Cloud TTS",
    "multi-agent systems"
  ],
  "Backend / Infra": [
    "FastAPI",
    "WebSockets",
    "Kubernetes",
    "Helm"
  ]
};

export const stack = {
  "Languages": [
    "Python",
    "Java",
    "C",
    "C++",
    "SQL",
    "Bash",
    "Node.js",
    "TypeScript"
  ],
  "ML": [
    "PyTorch",
    "TensorFlow",
    "Keras",
    "scikit-learn",
    "NLP",
    "CNNs",
    "LLM integration",
    "UMAP",
    "HDBSCAN"
  ],
  "Infrastructure": [
    "AWS (Lambda, EC2)",
    "Docker",
    "Kubernetes",
    "Helm",
    "FastAPI",
    "PostgreSQL",
    "REST APIs",
    "CI/CD",
    "Git",
    "React"
  ]
};

// Narrative and copy, keyed by the same ids as the facts. Length variants: short, line, story.
export const copy = {
  "awards": {
    "stem-c": {
      "short": "Authored the STEM+C Competition Grant, now permanent Virginia law.",
      "line": "I authored the STEM+C Competition Grant, now permanent Virginia law, which has distributed $1.7M+ and expanded access to 37,976 students.",
      "story": "I founded and authored the STEM+C Competition Grant. To pass it, I met with 100+ legislators across 107 advocacy meetings in a single legislative session. It is now permanent Virginia law, has distributed $1.7M+, and has expanded access to 37,976 students. In Henrico County Public Schools it enabled a 550% increase in FIRST LEGO League teams, across 72% of elementary and 75% of middle schools."
    },
    "gdg": {
      "short": "OpenSight, Top 3 winner across North America, GDG on Campus Solution Challenge 2026.",
      "line": "OpenSight was a Top 3 winner across North America in the Google Developer Groups on Campus Solution Challenge 2026, with a trip to Google's NYC office."
    },
    "congressional-app-challenge": {
      "short": "Congressional App Challenge winner, Virginia's First District, 2023.",
      "line": "patriotPerks, a veteran benefits app, won the 2023 Congressional App Challenge for Virginia's First District."
    },
    "eagle-scout": {
      "short": "Eagle Scout.",
      "line": "Eagle Scout, the highest rank in Scouting."
    },
    "mlsa": {
      "short": "Microsoft Learn Student Ambassador.",
      "line": "Microsoft Learn Student Ambassador."
    },
    "notion-ambassador": {
      "short": "Notion Campus Ambassador at Cornell.",
      "line": "Notion Campus Ambassador at Cornell."
    }
  },
  "experience": {
    "comsail": {
      "short": "3D diffusion model for turbulence. Seam error 74x to 1.07x.",
      "line": "I build a 3D diffusion model that generates large turbulence simulations from 64³ chunks, and I cut seam error between chunks from 74x to 1.07x real data.",
      "story": "Generating a large 3D turbulence simulation from smaller 64³ chunks leaves seams where the chunks meet. I built a 3D diffusion model that stitches them and cut seam error from 74x to 1.07x real data across 64 test volumes. I validated results with 3 physics-based accuracy tests and ran 20+ experiments on NERSC's supercomputer through Slurm. I also found a training method that removes seams but costs about 15% accuracy at large scale."
    },
    "stealth-edtech": {
      "short": "Founding engineer. Backend pipeline latency 900ms to 500ms.",
      "line": "As founding engineer at a stealth EdTech startup, I cut backend pipeline latency from 900ms to 500ms.",
      "story": "We're building an AI-powered course management tool. I cut backend pipeline latency from 900ms to 500ms. My full-stack work covers magic-link sign-in, Microsoft Graph and OneDrive, the Google Drive, Docs and Slides APIs, and multi-course support. The company is in stealth, so I don't name it here."
    },
    "rebase": {
      "short": "Forward deployed on AI spend intelligence for professional services firms.",
      "line": "At Rebase Labs I'm building AI spend intelligence for professional services firms, as an ML engineering intern and forward deployed engineer."
    },
    "armada": {
      "short": "Builder in Cornell's YC-backed founder community.",
      "line": "I'm a builder in Armada, Cornell's YC-backed founder community.",
      "story": "Armada is Cornell's YC-backed founder community. I build and ship projects there alongside student founders, with regular time in front of operators and investors."
    },
    "vt-nlp": {
      "short": "Led 10 people from no baseline to a 40%+ MAP gain.",
      "line": "I led a 10-person ML team at Virginia Tech's NLP Research Lab, redesigned its recommendation pipeline for a 40%+ MAP gain, and shipped pipelines to production for 45,000 users.",
      "story": "We built a recommendation pipeline from zero: no baseline, no ground truth, no prior signal. As an ML developer I started with unsupervised theme extraction (UMAP and HDBSCAN) on unlabeled data and PyTorch feature pipelines that cut inference latency by 250ms. As lead of the 10-person team I redesigned the recommendation pipeline for a 40%+ MAP gain, standardized our toolchain to cut cross-component integration time by 30%+, and shipped clustering, sentiment, visualization and LLM inference pipelines on Databricks to 45,000 users. I left in May 2026 when I transferred to Cornell."
    },
    "nomic": {
      "short": "Embedding visualization infrastructure for 250,000+ monthly users.",
      "line": "At Nomic AI I built embedding visualization and analytics infrastructure used by 250,000+ monthly active users.",
      "story": "I built embedding visualization and analytics infrastructure for 250,000+ monthly active users, plus ETL pipelines that turn raw text, images and embeddings into analytics-ready data. I processed large datasets with Hugging Face Transformers for training and production inference. In production I found and fixed 8 throughput bottlenecks in ML inference serving millions of records."
    }
  },
  "leadership": {
    "stem-c": {
      "short": "Authored the STEM+C Competition Grant, now permanent Virginia law.",
      "line": "I authored the STEM+C Competition Grant, now permanent Virginia law, which has distributed $1.7M+ and expanded access to 37,976 students.",
      "story": "I founded and authored the STEM+C Competition Grant. To pass it, I met with 100+ legislators across 107 advocacy meetings in a single legislative session. It is now permanent Virginia law, has distributed $1.7M+, and has expanded access to 37,976 students. In Henrico County Public Schools it enabled a 550% increase in FIRST LEGO League teams, across 72% of elementary and 75% of middle schools."
    },
    "vsas": {
      "short": "Founded a statewide student STEM advocacy conference.",
      "line": "I founded the Virginia STEM Advocacy Seminar, a statewide student conference that backed 4 STEM education bills that passed.",
      "story": "I founded the Virginia STEM Advocacy Seminar and ran it as founding director. Attendance grew from 40 to 88 students, and the seminar backed 4 STEM education bills that passed. I organized an advocacy event across 8 robotics teams that led to 107 one-on-one legislator meetings in one session, and hosted Breakfast with Robots, where legislators from 30+ offices watched live student demos."
    }
  },
  "numbers": [
    {
      "ref": "opensight",
      "figure": "Top 3",
      "line": "OpenSight placed among the top 3 teams across North America in the GDG on Campus Solution Challenge 2026."
    },
    {
      "ref": "stealth-edtech",
      "figure": "900ms to 500ms",
      "line": "Backend pipeline latency I cut as founding engineer at a stealth EdTech startup."
    },
    {
      "ref": "vt-nlp",
      "figure": "40%+",
      "line": "MAP gain from the recommendation pipeline I redesigned at Virginia Tech's NLP Research Lab, which started with no baseline."
    },
    {
      "ref": "vt-nlp",
      "figure": "45,000",
      "line": "Users served by the clustering, sentiment, visualization and LLM inference pipelines my team shipped."
    },
    {
      "ref": "vt-nlp",
      "figure": "10",
      "line": "People on the ML team I led at Virginia Tech."
    },
    {
      "ref": "vt-nlp",
      "figure": "250ms",
      "line": "Inference latency I cut with PyTorch feature pipelines."
    },
    {
      "ref": "vt-nlp",
      "figure": "30%+",
      "line": "Cut in cross-component integration time after I standardized the team's toolchain."
    },
    {
      "ref": "nomic",
      "figure": "250,000+",
      "line": "Monthly active users of the embedding visualization infrastructure I built at Nomic AI."
    },
    {
      "ref": "nomic",
      "figure": "8",
      "line": "Throughput bottlenecks I found and fixed in production ML inference at Nomic AI."
    },
    {
      "ref": "comsail",
      "figure": "74x to 1.07x",
      "line": "Seam error between generated 3D turbulence chunks, relative to real data, across 64 test volumes."
    },
    {
      "ref": "comsail",
      "figure": "about 15%",
      "line": "Accuracy given up at large scale by a training method I found that removes seams."
    },
    {
      "ref": "comsail",
      "figure": "20+",
      "line": "Experiments I ran on NERSC's supercomputer."
    },
    {
      "ref": "opensight",
      "figure": "under 60 seconds",
      "line": "An Amazon product search with OpenSight. Our own first try with the NVDA screen reader took about 10 minutes."
    },
    {
      "ref": "opensight",
      "figure": "20 of 20",
      "line": "Testers, working without sight in a simulated test, who finished OpenSight's four-step demo task without help."
    },
    {
      "ref": "wildfire",
      "figure": "100,000+",
      "line": "NASA VIIRS and MODIS datapoints behind my wildfire spread model."
    },
    {
      "ref": "algae",
      "figure": "0.761 to 0.512",
      "line": "My algae bloom model's ROC-AUC in-sample, then on two states it had never seen."
    },
    {
      "ref": "algae",
      "figure": "0.58 to 0.64",
      "line": "Cross-state ROC-AUC, the bloom signal that transfers to new states."
    },
    {
      "ref": "stem-c",
      "figure": "$1.7M+",
      "line": "Distributed by the STEM+C Competition Grant, which I authored."
    },
    {
      "ref": "stem-c",
      "figure": "37,976",
      "line": "Students with expanded access through the STEM+C Competition Grant."
    },
    {
      "ref": "stem-c",
      "figure": "107",
      "line": "Advocacy meetings with 100+ legislators in one session to pass it."
    },
    {
      "ref": "stem-c",
      "figure": "550%",
      "line": "Increase in FIRST LEGO League teams in Henrico County Public Schools."
    },
    {
      "ref": "vsas",
      "figure": "40 to 88",
      "line": "Students at the Virginia STEM Advocacy Seminar as it grew."
    },
    {
      "ref": "vsas",
      "figure": "4",
      "line": "STEM education bills the seminar backed that passed."
    }
  ],
  "person": {
    "name": "Abhijit Somala",
    "nameLine": "Abhijit Somala. ML researcher at Cornell and founding engineer at a stealth EdTech startup.",
    "short": "ML researcher at Cornell, founding engineer at a stealth EdTech startup.",
    "line": "I build ML for the people existing tools leave out, and I report how well it works, limits included.",
    "lineAlternates": [
      "I build ML systems, from diffusion models for 3D turbulence to a multi-agent voice assistant, and I report what each one costs as well as what it gains.",
      "I turn messy signal into something a person can act on, from a spoken request that becomes a finished web task to unlabeled data that becomes recommendations."
    ],
    "story": "I'm a junior at Cornell studying Operations Research and Engineering. I do ML research in the CoMSAIL Lab, I'm a founding engineer at a stealth EdTech startup and an ML engineering intern at Rebase Labs, and I'm a builder in Armada, Cornell's YC-backed founder community. A lot of what I build starts from a gap: screen readers that can't act on a page, a recommendation pipeline with no baseline or ground truth, small lakes that NOAA's bloom product can't resolve. I report what each system gained and what it cost, including my algae bloom model, which scored 0.761 in-sample and 0.512 on states it had never seen.",
    "method": "Operations Research shows up in how I report work: what improved, by how much, and what it cost.",
    "now": {
      "items": [
        "Reading figures, charts and flowcharts aloud. No screen reader can reach them, and they're the top item on OpenSight's roadmap.",
        "Diffusion models that generate 3D turbulence, checked with physics-based accuracy tests."
      ]
    },
    "education": "Junior at Cornell in Operations Research and Engineering, after transferring from Computer Engineering at Virginia Tech."
  },
  "projects": {
    "opensight": {
      "short": "Voice assistant that finishes web tasks for blind and low-vision users.",
      "line": "OpenSight is a multi-agent voice assistant we built to do web tasks for blind and low-vision users instead of reading the page aloud.",
      "why": "We built it because screen readers describe a page, they don't act on it.",
      "story": "Screen readers describe a page but don't act on it, and our own first try at an Amazon product search with the NVDA screen reader took about 10 minutes. With OpenSight you say what you want, Gemini hands it to a research, shopping, calendar or general agent that does the task, and the result comes back as speech. The same search took under 60 seconds, and all 20 testers, working without sight in a simulated test, finished the four-step demo task without help. The desktop client and Cloud Run backend are live, Android is a proof of concept, and trials with blind and low-vision testers are next.",
      "team": "Built by a team of 3: Dhruv Mulajkar, Nico Parong and me.",
      "recognition": "Top 3 winner across North America, GDG on Campus Solution Challenge 2026.",
      "status": "Desktop client and backend live. Android is a proof of concept.",
      "demoLabel": "Watch the OpenSight demo video"
    },
    "wildfire": {
      "short": "Wildfire spread prediction from 100,000+ NASA satellite datapoints.",
      "line": "A deep learning model in TensorFlow that predicts wildfire spread, trained on 100,000+ NASA environmental datapoints from VIIRS and MODIS.",
      "story": "I built a deep learning pipeline in TensorFlow and Keras to predict how a wildfire spreads. It trains on 100,000+ NASA environmental datapoints from the VIIRS and MODIS satellite instruments, processed with Python, Pandas, NumPy and SQL. I containerized it, deployed it with Helm on Kubernetes, and presented it at local, state and international competitions. I finished it in Jul 2024 and don't have a final accuracy figure to report for it.",
      "status": "Completed Jul 2024."
    },
    "algae": {
      "short": "Toxic algal bloom detection, tested on states the model never saw.",
      "line": "I labeled satellite imagery with lab-measured microcystin to detect toxic algal blooms, then tested whether the model works on states it had never seen.",
      "story": "Chlorophyll shows that algae is there, not that it is toxic, so I labeled NASA MODIS imagery with lab-measured microcystin from the EPA/USGS Water Quality Portal. In-sample cross-validation gave ROC-AUC 0.761, but on two states the model had never seen it scored 0.512, close to chance, because the folds had let it learn which lakes tend to bloom. Across states, the signal that transfers sits at ROC-AUC 0.58 to 0.64, and no modeling change I tried moved it. The limit is MODIS's 500 m pixels over small lakes, so higher-resolution imagery is the next lever.",
      "status": "Research pipeline with a negative headline. Not a deployable detector."
    },
    "serenade": {
      "short": "HackHarvard build: an ad made from the song you're hearing.",
      "line": "At HackHarvard our 3-person team built Seren[ad]e, a pipeline that ends a song with an ad whose backing music is generated from the song itself.",
      "story": "Audio ads break the listening experience. Seren[ad]e takes a song and a provided ad voice track and returns one audio file, with backing music generated from the song so the ad plays as the song's ending. Chalk picks the ad that fits the listener's situation from Spotify and other data, so a run gets a sports ad, and that choice feeds a Factory Droid pipeline as a parameter. I owned the Droid loop slice of that pipeline.",
      "status": "Hackathon build, Oct 2026. The repo is private."
    }
  },
  "site": {
    "actions": {
      "resume": {
        "label": "Résumé",
        "action": "Download my résumé (PDF)"
      },
      "experience": {
        "label": "Experience",
        "action": "See where I've worked"
      },
      "projects": {
        "label": "Projects",
        "action": "See what I've built"
      },
      "contact": {
        "label": "Contact",
        "action": "Email me"
      }
    },
    "contact": {
      "email": "Email",
      "github": "GitHub",
      "linkedin": "LinkedIn",
      "copyEmail": "Copy my email address",
      "copied": "Email address copied.",
      "copyFailed": "Copying didn't work. My email is {email}."
    },
    "sections": {
      "about": "About",
      "education": "Education",
      "experience": "Experience",
      "projects": "Projects",
      "awards": "Awards",
      "leadership": "Public impact",
      "numbers": "Numbers",
      "contact": "Contact"
    },
    "links": {
      "repo": "Read the code on GitHub",
      "noRepo": "No public repo for this one.",
      "back": "Back",
      "close": "Close",
      "skip": "Skip to content"
    },
    "status": {
      "current": "Now",
      "past": "Before",
      "inProgress": "In progress",
      "complete": "Complete",
      "present": "present",
      "stealth": "Company in stealth. Name withheld.",
      "team": "Team project"
    },
    "states": {
      "noResults": "Nothing I've written matches \"{query}\". Try OpenSight, latency or résumé.",
      "loadingModel": "Loading the search model ({size}). Keyword search works while it loads.",
      "demoFailed": "This demo didn't load. Everything it shows is also written out on this page.",
      "noWebGL": "This view needs WebGL, which this browser doesn't have. The same content is on this page as text.",
      "resumeMissing": "My résumé isn't posted here yet. Email me and I'll send it.",
      "soundOff": "Sound is off. Turn it on to hear this.",
      "reducedMotion": "Motion is reduced to match your system setting.",
      "illustrative": "Illustration. Simulated data, not a measured result."
    }
  }
};
