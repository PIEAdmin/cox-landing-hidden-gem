# Cox Landing Hidden Gem

Waterfront event venue website for Cox Landing Hidden Gem, Bolivia NC.

## Architecture

- **Frontend**: Static HTML/CSS/JS hosted on Netlify
- **Calendar API**: Netlify serverless function (`netlify/functions/calendar/`)
- **Hold Requests**: Form submissions → Netlify function → Tasklet webhook → Gmail notification to Tammy
- **Admin Panel**: `admin.html` — password-protected calendar management

## Setup

1. Connect this repo to Netlify (auto-deploys on push to `main`)
2. Set `WEBHOOK_URL` environment variable in Netlify dashboard
3. Set `ADMIN_PASSWORD` environment variable for admin panel access

## Deployment

Push to `main` branch → Netlify auto-builds and deploys.

## Contact

Site: [coxlandinghiddengem.com](https://coxlandinghiddengem.com)
