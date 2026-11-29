# 🌐 KinPulse Cloud Deployment & Custom Domain Guide

This guide explains how to make **KinPulse** accessible to all your siblings over the internet with a public cloud domain (e.g. `https://kinpulse.yourdomain.com` or `https://your-family.onrender.com`), with 24/7 background scheduling and automatic SSL (HTTPS).

---

## 📋 Architecture Overview
Because KinPulse:
1. Keeps an automated **daily background timer** to check for 2-day reminder rules,
2. Stores family data and audit logs in an SQLite database,
3. Evaluates and dispatches secret emails & WhatsApp alerts,

The best cloud hosts are **persistent container platforms** (like **Render**, **Railway**, or **Fly.io**) or a **Cloudflare Tunnel**.

---

## 🚀 Method 1: Render.com (Recommended — Easiest & Free)

Render provides free hosting with automatic HTTPS and support for Docker and custom domains.

### Step 1: Put your KinPulse code on GitHub
1. Create a free account at [github.com](https://github.com) if you don't have one.
2. Create a new repository named `kinpulse` (can be private or public).
3. Push your files to GitHub:
   ```bash
   git init
   git add .
   git commit -m "KinPulse Sibling Birthday Radar"
   git branch -M main
   git remote add origin https://github.com/<your-username>/kinpulse.git
   git push -u origin main
   ```

### Step 2: Deploy on Render
1. Go to [render.com](https://render.com) and sign in.
2. Click **New +** > **Web Service**.
3. Connect your GitHub repository `kinpulse`.
4. Render will detect the `Dockerfile` automatically:
   - **Name**: `kinpulse`
   - **Region**: Choose the closest to you.
   - **Instance Type**: **Free** (or Starter for permanent disk).
5. (Optional) Under **Advanced**, add a Persistent Disk:
   - **Name**: `kinpulse-data`
   - **Mount Path**: `/data`
   - **Size**: 1 GB
6. Click **Create Web Service**.

Your app is now live at: `https://kinpulse-xxxx.onrender.com`!

### Step 3: Connect Your Custom Domain
1. In your Render service dashboard, click **Settings** > **Custom Domains**.
2. Click **Add Custom Domain** (e.g., `birthdays.yourfamily.com` or `yourfamily.com`).
3. Log into your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.) and add the DNS record shown by Render:
   - **Type**: `CNAME`
   - **Name**: `birthdays` (or `@`)
   - **Value**: Your Render domain (e.g., `kinpulse.onrender.com`)
4. Render automatically generates a free Let's Encrypt SSL certificate within a few minutes!

---

## 🚂 Method 2: Railway.app (Ultra-Fast 2-Minute Deployment)

1. Sign up at [railway.app](https://railway.app).
2. Click **New Project** > **Deploy from GitHub Repo**.
3. Select your `kinpulse` repo.
4. Click on the deployed service card > **Settings** > **Networking** > **Generate Domain**.
5. You instantly get a live URL: `https://kinpulse-production.up.railway.app`.
6. To attach a custom domain: Click **Custom Domain** and enter your domain name.

---

## ✈️ Method 3: Fly.io (Native SQLite & Global Edge)

1. Install Fly CLI:
   - Windows PowerShell: `iwr https://fly.io/install.ps1 -useb | iex`
2. In this project folder, run:
   ```powershell
   fly launch
   ```
3. Create a persistent volume for the SQLite database:
   ```powershell
   fly volumes create kinpulse_data --size 1
   ```
4. Deploy:
   ```powershell
   fly deploy
   ```
5. Add your custom domain:
   ```powershell
   fly certs add birthdays.yourfamily.com
   ```

---

## ⚡ Method 4: Cloudflare Tunnel (Instant Public Domain from your PC — Zero Server Cost)

If you want your siblings to access the app running directly on your current computer without signing up for cloud hosting:

1. Download **Cloudflare Tunnel (`cloudflared`)** from [developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).
2. Run this single command:
   ```powershell
   cloudflared tunnel --url http://localhost:3456
   ```
3. Cloudflare gives you an instant, secure public HTTPS URL (e.g. `https://random-words.trycloudflare.com`).
4. Share that link with your siblings! They can open it from anywhere in the world on their iPhones or Android phones.

---

## 🔒 Post-Deployment Checklist

Once your app is live in the cloud:
1. **Visit the app URL on your phone**:
   Ensure it looks crisp, responsive, and buttons work smoothly.
2. **Configure Email & SMS Gateways**:
   Open the **Settings** tab in KinPulse:
   - **Email**: Enter your **Resend API Key** (from [resend.com](https://resend.com) - free 3,000 emails/mo) or custom SMTP.
   - **SMS**: Enter your Twilio credentials if you want SMS dispatches.
   - Uncheck "Live Simulator Mode" to enable real outgoing dispatches.
3. **Share the Link with Siblings**:
   Send the cloud domain to your siblings so they can bookmark it or add it to their phone home screen!
