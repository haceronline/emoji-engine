// src/ui/MainMenu.js
// Simple UI to select between Games - DOM Overlay Version

class MainMenu {
    constructor(app) {
        this.app = app;
        this.container = null;
        this.createDOM();
    }

    createDOM() {
        this.container = document.createElement('div');
        Object.assign(this.container.style, {
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            textAlign: 'center',
            zIndex: '1000'
        });

        // Title
        let title = document.createElement('h1');
        title.innerText = "PROCEDURAL ENGINE";
        Object.assign(title.style, {
            color: 'white',
            fontFamily: 'sans-serif',
            fontSize: '40px',
            marginBottom: '40px',
            textShadow: '0 0 10px #00f3ff'
        });
        this.container.appendChild(title);

        // Buttons
        this.createButton("URBAN EXPLORER", () => this.selectGame('WALKER'));
        this.createButton("NEON DRIFT", () => this.selectGame('DRIFT'));

        document.body.appendChild(this.container);
    }

    createButton(label, action) {
        let btn = document.createElement('button');
        btn.innerText = label;
        Object.assign(btn.style, {
            padding: '15px 40px',
            fontSize: '18px',
            background: 'rgba(0, 0, 0, 0.6)',
            border: '2px solid white',
            color: 'white',
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            fontFamily: 'sans-serif'
        });

        btn.onmouseover = () => {
            btn.style.background = '#00f3ff';
            btn.style.color = 'black';
            btn.style.boxShadow = '0 0 20px #00f3ff';
        };
        btn.onmouseout = () => {
            btn.style.background = 'rgba(0, 0, 0, 0.6)';
            btn.style.color = 'white';
            btn.style.boxShadow = 'none';
        };
        btn.onclick = action;

        this.container.appendChild(btn);
    }

    selectGame(mode) {
        // Destroy Menu
        if (this.container) {
            this.container.remove();
            this.container = null;
        }
        this.app.loadGame(mode);
    }

    update() {
        // DOM handles interaction
    }

    draw() {
        // Optional Background effect behind UI
        background(20);

        // Rotating Grid effect
        push();
        stroke(255, 50);
        noFill();
        rotateX(frameCount * 0.005);
        rotateY(frameCount * 0.005);
        box(800);
        pop();
    }
}

