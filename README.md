# BigQuery Release Notes Tracker & Broadcaster

A premium single-page web application built with Python Flask and plain vanilla HTML, JavaScript, and CSS that fetches the Google Cloud BigQuery release notes feed and lets you instantly draft, format, and broadcast updates to Twitter / X.

![Screenshot of the App](https://raw.githubusercontent.com/username/repo/main/static/img/screenshot.png) <!-- Replace with your screenshot link -->

## 🌟 Key Features

* **Real-time Feed Parsing**: Fetches the official [BigQuery Release Notes Atom Feed](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml) and groups day-by-day batch updates into separate category cards.
* **Category Tagging**: Auto-categorizes release entries into **Features**, **Announcements**, **Issues**, **Deprecations**, or **Others**.
* **Keyword Search & Filters**: Instant full-text search and category pills to find relevant updates.
* **Smart Twitter Composer**: 
  * **X Character Policy Alignment**: Real-time counter that handles URL shortening rules (URLs always count as 23 characters).
  * **Interactive Progress Ring**: Circular SVG progress bar that turns warning-yellow and error-red.
  * **Text Truncation Helper**: Smart truncation that cuts off at the nearest sentence boundary to avoid broken words or half-sentences under the 280-character limit.
  * **Hashtag Generator**: Appends `#BigQuery #GoogleCloud #GCP` automatically.
* **In-Memory Caching**: Caches feed data for 5 minutes to prevent hitting rate limits, with a manual **Force Refresh** bypass (including spinner loaders) and automatic error fallbacks.
* **Dual-Theme Design**: Gorgeous responsive dark mode by default with light mode toggle support.

## 🛠️ Tech Stack
* **Backend**: Python Flask, Requests, BeautifulSoup4
* **Frontend**: HTML5, Vanilla CSS3 (Custom properties/grids/animations), Vanilla ES6 JavaScript (No frameworks)
* **API Integration**: Twitter/X Web Intent API

## 🚀 Getting Started

### Prerequisites
* Python 3.8 or higher

### Installation
1. Clone this repository:
   ```bash
   git clone https://github.com/your-username/bigquery-release-notes.git
   cd bigquery-release-notes
   ```
2. Set up a virtual environment and activate it:
   ```bash
   python -m venv .venv
   # On Windows:
   .venv\Scripts\activate
   # On macOS/Linux:
   source .venv/bin/activate
   ```
3. Install the required dependencies:
   ```bash
   pip install flask requests beautifulsoup4
   ```
4. Run the Flask application:
   ```bash
   python app.py
   ```
5. Open your browser and navigate to `http://127.0.0.1:5000`.

## 📄 License
This project is open-source and licensed under the MIT License.
