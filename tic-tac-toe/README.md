<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/111a4b90-8953-41f9-806c-69eccbc4ffac

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in `.env.local` to your Gemini API key if you want commentary generation
3. Run the app:
   `npm run dev`

## Deploy to Netlify

This app is a Vite-powered static site and can be deployed directly to Netlify.

1. Connect your repository to Netlify or drag the project folder into Netlify Drop.
2. Set the build command to:
   `npm run build`
3. Set the publish directory to:
   `dist`
4. Add the following redirect rule if prompted:
   `/* /index.html 200`

The repository already includes `netlify.toml` so Netlify should detect the correct build settings automatically.

### Optional environment variable

If you want AI commentary to work in production, add `GEMINI_API_KEY` as an environment variable in Netlify site settings.
