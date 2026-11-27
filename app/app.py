from flask import Flask, request, render_template, render_template_string, jsonify, session, redirect, url_for
import os
import sqlite3
import hashlib

app = Flask(__name__)
app.secret_key = "ramayana-vanar-sena-secret-2024"

FLAG = os.environ.get("FLAG", "PinakaCTF{sst1_t0_rce_j4y_shr1_r4m}")

def init_db():
    conn = sqlite3.connect('/tmp/ramayana.db')
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users
                 (id INTEGER PRIMARY KEY, username TEXT, password TEXT, role TEXT, codename TEXT)''')
    c.execute('''CREATE TABLE IF NOT EXISTS messages
                 (id INTEGER PRIMARY KEY, sender TEXT, content TEXT, timestamp TEXT)''')
    # Ayodhya members
    c.execute("INSERT OR IGNORE INTO users VALUES (1, 'rama', 'maryada_purushottam', 'elite', 'Rama')")
    c.execute("INSERT OR IGNORE INTO users VALUES (2, 'lakshmana', 'anujadevotee', 'member', 'Lakshmana')")
    c.execute("INSERT OR IGNORE INTO users VALUES (3, 'sita', 'janakdulari', 'member', 'Sita')")
    c.execute("INSERT OR IGNORE INTO users VALUES (4, 'hanuman', 'jaishriram', 'recruit', 'Hanuman')")
    # Intercepted messages from Lanka
    c.execute("INSERT OR IGNORE INTO messages VALUES (1, 'Vishwamitra', 'The template engine holds our secrets. Render wisely, O warrior.', '0000-01-01')")
    c.execute("INSERT OR IGNORE INTO messages VALUES (2, 'Rama', 'Our greeting system is... special. The Jinja2 mantra runs deep.', '0000-01-02')")
    c.execute("INSERT OR IGNORE INTO messages VALUES (3, 'Hanuman', 'I found something in /flag.txt - but how do I read it from Lanka?', '0000-01-03')")
    conn.commit()
    conn.close()

init_db()

# ===== ROUTES =====

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        username = request.form.get('username', '').lower()
        password = request.form.get('password', '')
        conn = sqlite3.connect('/tmp/ramayana.db')
        c = conn.cursor()
        c.execute("SELECT * FROM users WHERE username=? AND password=?", (username, password))
        user = c.fetchone()
        conn.close()
        if user:
            session['user'] = username
            session['role'] = user[3]
            session['codename'] = user[4]
            return redirect(url_for('dashboard'))
        error = "Wrong credentials. Ravana's spies are watching."
    return render_template('login.html', error=error)

@app.route('/dashboard')
def dashboard():
    if 'user' not in session:
        return redirect(url_for('login'))
    conn = sqlite3.connect('/tmp/heist.db')
    c = conn.cursor()
    c.execute("SELECT * FROM messages")
    messages = c.fetchall()
    conn.close()
    return render_template('dashboard.html',
                           user=session['user'],
                           codename=session['codename'],
                           role=session['role'],
                           messages=messages)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))

# ===== VULNERABLE ENDPOINT =====
# "Personalized Greeting System" - SSTI vulnerable!
@app.route('/greet', methods=['GET', 'POST'])
def greet():
    if 'user' not in session:
        return redirect(url_for('login'))

    result = None
    error = None

    if request.method == 'POST':
        name = request.form.get('name', '')

        # Weak filter - only blocks obvious payloads
        blacklist = ['__class__', 'subprocess', 'popen', 'system']
        
        if any(b in name.lower() for b in blacklist):
            error = "Rama says: 'Suspicious mantra detected. Vanar Sena has been alerted.'"
        elif len(name) > 100:
            error = "Name too long!"
        else:
            try:
                # VULNERABLE: User input directly in template string!
                template = f"<h2>🏹 Jai Shri Ram, {name}!</h2><p>Vishwamitra has assigned you a divine mission for Lanka.</p>"
                result = render_template_string(template)
            except Exception as e:
                error = f"Template error: {str(e)}"

    return render_template('greet.html', result=result, error=error)

# ===== INTEL ROOM (elite only) =====
@app.route('/intel')
def intel():
    if 'user' not in session:
        return redirect(url_for('login'))
    if session.get('role') != 'elite':
        return render_template('denied.html')
    return render_template('intel.html', flag=FLAG)

# ===== FLAG endpoint - only via RCE =====
@app.route('/flag')
def flag():
    # Only accessible via SSRF/RCE - direct access blocked
    ip = request.remote_addr
    if ip not in ['127.0.0.1', '::1']:
        return jsonify({"error": "Access denied. This endpoint is for internal use only."}), 403
    return jsonify({"flag": FLAG})


@app.route('/hints')
def hints():
    if 'user' not in session:
        return redirect(url_for('login'))
    return render_template('hints.html')

if __name__ == '__main__':
    # Write flag to file too (alternative path)
    with open('/tmp/flag.txt', 'w') as f:
        f.write(FLAG)
    app.run(host='0.0.0.0', port=5000, debug=False)
# Add hints route (already in app.py body, adding separately)
