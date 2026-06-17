import os
from datetime import datetime
import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache configurations
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
cache = {
    "data": None,
    "last_fetched": None
}
CACHE_DURATION_SEC = 300  # 5 minutes

def parse_entry_content(content_html):
    if not content_html:
        return []
    
    soup = BeautifulSoup(content_html, 'html.parser')
    h3_tags = soup.find_all('h3')
    
    if not h3_tags:
        text = soup.get_text().strip()
        text = " ".join(text.split())
        return [{
            'type': 'Update',
            'html': content_html,
            'text': text
        }]
    
    updates = []
    for h3 in h3_tags:
        update_type = h3.get_text().strip()
        
        # Collect sibling elements until the next h3
        sibling_html = []
        sibling_text = []
        sibling = h3.next_sibling
        while sibling and sibling.name != 'h3':
            if sibling.name:
                sibling_html.append(str(sibling))
                sibling_text.append(sibling.get_text())
            elif isinstance(sibling, str) and sibling.strip():
                sibling_html.append(sibling)
                sibling_text.append(sibling)
            sibling = sibling.next_sibling
            
        html_str = "".join(sibling_html).strip()
        text_str = " ".join(" ".join(sibling_text).split()).strip()
        
        updates.append({
            'type': update_type,
            'html': html_str,
            'text': text_str
        })
    return updates

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        xml_content = response.content
        
        # Parse XML
        namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(xml_content)
        
        entries = []
        for entry_node in root.findall('atom:entry', namespaces):
            title_node = entry_node.find('atom:title', namespaces)
            date_str = title_node.text.strip() if title_node is not None else ""
            
            updated_node = entry_node.find('atom:updated', namespaces)
            updated_raw = updated_node.text.strip() if updated_node is not None else ""
            
            link_node = entry_node.find('atom:link', namespaces)
            link_url = ""
            if link_node is not None:
                link_url = link_node.attrib.get('href', '').strip()
                
            content_node = entry_node.find('atom:content', namespaces)
            content_html = content_node.text if content_node is not None else ""
            
            updates = parse_entry_content(content_html)
            
            entries.append({
                'date': date_str,
                'updated_raw': updated_raw,
                'link': link_url,
                'updates': updates
            })
            
        return {
            "status": "success",
            "last_updated": datetime.now().isoformat(),
            "entries": entries
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e),
            "last_updated": datetime.now().isoformat() if not cache["last_fetched"] else cache["last_fetched"].isoformat(),
            "entries": []
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('force_refresh', 'false').lower() == 'true'
    now = datetime.now()
    
    # Check if cache is valid and we are not forcing a refresh
    if not force_refresh and cache["data"] and cache["last_fetched"]:
        elapsed = (now - cache["last_fetched"]).total_seconds()
        if elapsed < CACHE_DURATION_SEC:
            return jsonify(cache["data"])
            
    # Fetch fresh data
    feed_data = fetch_and_parse_feed()
    if feed_data["status"] == "success":
        cache["data"] = feed_data
        cache["last_fetched"] = now
    elif cache["data"]:
        # Fallback to cache on error
        fallback_data = cache["data"].copy()
        fallback_data["warning"] = f"Failed to refresh. Showing cached data from {cache['last_fetched'].strftime('%Y-%m-%d %H:%M:%S')}."
        return jsonify(fallback_data)
        
    return jsonify(feed_data)

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
