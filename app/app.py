from flask import Flask, request, render_template, render_template_string, jsonify, session, redirect, url_for
import os
import sqlite3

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
    c.execute("INSERT OR IGNORE INTO users VALUES (1, 'rama', 'maryada_purushottam', 'elite', 'Rama')")
    c.execute("INSERT OR IGNORE INTO users VALUES (2, 'lakshmana', 'anujadevotee', 'member', 'Lakshmana')")
    c.execute("INSERT OR IGNORE INTO users VALUES (3, 'sita', 'janakdulari', 'member', 'Sita')")
    c.execute("INSERT OR IGNORE INTO users VALUES (4, 'hanuman', 'jaishriram', 'recruit', 'Hanuman')")
    c.execute("INSERT OR IGNORE INTO messages VALUES (1, 'Vishwamitra', 'Lanka ki suraksha pranaali mein sudhaar ki zaroorat hai. Hum unhe harana chahte hain.', '0000-01-01')")
    c.execute("INSERT OR IGNORE INTO messages VALUES (2, 'Rama', 'Vanar Sena ka swagat pranali abhi tayaar nahin hai. Jald hi prapt hogi.', '0000-01-02')")
    c.execute("INSERT OR IGNORE INTO messages VALUES (3, 'Hanuman', 'Lanka ka dvaar tooda. Sita ka pata chala. Agle kadam ki prateeksha hai.', '0000-01-03')")
    conn.commit()
    conn.close()

init_db()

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

@app.route('/greet', methods=['GET', 'POST'])
def greet():
    if 'user' not in session:
        return redirect(url_for('login'))

    result = None
    error = None

    if request.method == 'POST':
        name = request.form.get('name', '')

        blacklist = ['__class__', 'subprocess', 'popen', 'system']

        if any(b in name.lower() for b in blacklist):
            error = "Rama says: 'Suspicious mantra detected. Vanar Sena has been alerted.'"
        elif len(name) > 100:
            error = "Name too long!"
        else:
            try:
                template = f"<h2>&#127936; Jai Shri Ram, {name}!</h2><p>Vishwamitra has assigned you a divine mission for Lanka.</p>"
                result = render_template_string(template)
            except Exception as e:
                error = f"Error: {str(e)}"

    return render_template('greet.html', result=result, error=error)

@app.route('/intel')
def intel():
    if 'user' not in session:
        return redirect(url_for('login'))
    if session.get('role') != 'elite':
        return render_template('denied.html')
    return render_template('intel.html', flag=FLAG)

@app.route('/flag')
def flag():
    ip = request.remote_addr
    if ip not in ['127.0.0.1', '::1']:
        return jsonify({"error": "Access denied."}), 403
    return jsonify({"flag": FLAG})

if __name__ == '__main__':
    with open('/tmp/flag.txt', 'w') as f:
        f.write(FLAG)
    app.run(host='0.0.0.0', port=5000, debug=False)
