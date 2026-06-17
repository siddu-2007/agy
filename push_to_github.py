import os
import base64
import json
import getpass
import requests

FILES_TO_PUSH = [
    ".gitignore",
    "README.md",
    "app.py",
    "templates/index.html",
    "static/css/style.css",
    "static/js/app.js"
]

def main():
    print("==================================================")
    print("     GitHub Direct API Publisher (No Git Required)")
    print("==================================================")
    print("This script will upload your project files directly to GitHub.")
    print("To do this, you will need a GitHub Personal Access Token (classic or fine-grained).")
    print("You can generate one at: https://github.com/settings/tokens")
    print("Ensure the token has 'repo' scopes (classic) or read/write access to contents (fine-grained).\n")

    # Gather user details
    token = getpass.getpass("Enter your GitHub Personal Access Token: ").strip()
    if not token:
        print("Error: Personal Access Token is required.")
        return

    username = input("Enter your GitHub username: ").strip()
    if not username:
        print("Error: GitHub username is required.")
        return

    repo_name = input("Enter repository name [bigquery-release-notes]: ").strip()
    if not repo_name:
        repo_name = "bigquery-release-notes"

    is_private_input = input("Make repository private? (y/n) [n]: ").strip().lower()
    is_private = is_private_input == 'y'

    headers = {
        "Authorization": f"token {token}",
        "Accept": "application/vnd.github.v3+json"
    }

    # 1. Verify credentials and find repo
    print(f"\nChecking if repository '{username}/{repo_name}' exists...")
    repo_url = f"https://api.github.com/repos/{username}/{repo_name}"
    response = requests.get(repo_url, headers=headers)

    if response.status_code == 200:
        print(f"Repository '{repo_name}' already exists. Files will be updated.")
    elif response.status_code == 404:
        # Create Repository
        print(f"Repository not found. Creating a new repository '{repo_name}'...")
        create_url = "https://api.github.com/user/repos"
        create_data = {
            "name": repo_name,
            "private": is_private,
            "description": "BigQuery Release Notes Tracker & Broadcaster Flask web application",
            "auto_init": False
        }
        create_res = requests.post(create_url, headers=headers, json=create_data)
        if create_res.status_code == 201:
            print(f"Successfully created repository: https://github.com/{username}/{repo_name}")
        else:
            print(f"Failed to create repository. Status: {create_res.status_code}")
            print(create_res.text)
            return
    else:
        print(f"Authentication failed or API returned error. Status: {response.status_code}")
        print(response.text)
        return

    # 2. Push each file
    print("\nUploading files...")
    for rel_path in FILES_TO_PUSH:
        local_path = rel_path.replace("/", os.sep)
        if not os.path.exists(local_path):
            print(f"⚠️ Warning: File {rel_path} not found locally, skipping.")
            continue

        print(f"Uploading {rel_path}...")
        
        # Read content
        with open(local_path, "rb") as f:
            content_bytes = f.read()
            content_b64 = base64.b64encode(content_bytes).decode("utf-8")

        # Check if file exists in the repo to get its SHA (required for updates)
        file_url = f"https://api.github.com/repos/{username}/{repo_name}/contents/{rel_path}"
        file_res = requests.get(file_url, headers=headers)
        
        sha = None
        if file_res.status_code == 200:
            file_info = file_res.json()
            sha = file_info.get("sha")

        # Prepare update body
        commit_data = {
            "message": f"Upload {rel_path} via API",
            "content": content_b64,
            "branch": "main"
        }
        if sha:
            commit_data["sha"] = sha

        # Put contents
        put_res = requests.put(file_url, headers=headers, json=commit_data)
        if put_res.status_code in [200, 201]:
            action = "Updated" if sha else "Created"
            print(f"✅ {action} {rel_path} successfully.")
        else:
            print(f"❌ Failed to upload {rel_path}. Status: {put_res.status_code}")
            print(put_res.text)

    print("\n==================================================")
    print("🎉 Push process completed!")
    print(f"Repository URL: https://github.com/{username}/{repo_name}")
    print("==================================================")

if __name__ == "__main__":
    main()
