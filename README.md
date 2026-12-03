# Umukunzi

Umukunzi is a personalized, multi-day love-letter experience built with React and Vite. It includes photo memories, a quiz, and proposal and celebration screens. Quiz answers and other shared state can sync between devices through Firebase.

## Live site

The live site is [umukunzi.vercel.app](https://umukunzi.vercel.app).

## Run it on another computer

You need:

- Git
- Node.js 20 LTS or newer, which includes npm
- Access to this GitHub repository

In a terminal, run:

```bash
git clone https://github.com/nicarl257/Umukunzi.git
cd Umukunzi
npm ci
npm run dev
```

Open the local address printed by Vite, usually `http://localhost:5173`. Keep the terminal running while you use the app; press `Ctrl+C` to stop the development server.

## Build and preview

To create and preview a production build locally:

```bash
npm run build
npm run preview
```

The production files are written to `dist/`.

## Firebase

The Firebase web-app configuration is currently in [`src/lib/firebase.js`](src/lib/firebase.js), so a separate `.env` file is not needed to run this checkout. The app uses Firestore for shared quiz answers, proposal state, unlock status, and timeline feedback; these features need an internet connection and working Firestore security rules. Firebase web configuration is included in client-side code and is not a substitute for securing the database with Firestore rules.

If you use a different Firebase project, update the configuration in `src/lib/firebase.js` and set up Firestore and suitable security rules in that project.

## Deployments

The project is configured for Vite. If the GitHub repository is connected to Vercel, pushing a commit to the production branch triggers a new deployment. The Vercel dashboard shows the deployment status and the live URL.
