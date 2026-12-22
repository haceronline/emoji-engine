// Character.js
// Orchestrator: connects logic with visuals, for either skin of ME.
//
// Games may set, at any time:
//   act      a move of the mannequin (Mannequin.MOVES) to show instead of the clip
//   crouch   0-1, how low the body is
//   onFeet   true when the game itself moves the character up and down

class Character {
    constructor(config) {
        this.config = config;
        this.act = null;
        this.crouch = 0;
        this.onFeet = false;

        // Systems
        this.physics = new PhysicsEngine(config); // Minimal
        this.animator = new AnimationController(config);
        this.renderer = new Renderer(config); // Visuals

        // Setup Clips
        this.animator.addClip('WALK', new WalkClip(config));
        this.animator.addClip('RUN', new RunClip(config));
        this.animator.addClip('JUMP', new JumpClip(config));
        this.animator.addClip('WAVE', new WaveClip(config));
        // Use IdleClip
        this.animator.addClip('IDLE', new IdleClip(config));

        // Action clips (guarded: not every page loads them)
        if (typeof CelebrateClip !== 'undefined') this.animator.addClip('CELEBRATE', new CelebrateClip(config));
        if (typeof PickupClip !== 'undefined') this.animator.addClip('PICKUP', new PickupClip(config));
        if (typeof DanceClip !== 'undefined') this.animator.addClip('DANCE', new DanceClip(config));

        // Moves saved in MOVE
        if (typeof AnimationClipRegistry !== 'undefined') AnimationClipRegistry.installInto(this.animator, { anatomy: config.anatomy });

        // Set Active
        this.animator.activeClip = this.animator.clips['IDLE'];
    }

    /**
     * Refresh renderer and physics when CONFIG changes (anatomy, colors, etc.).
     * Far cheaper than creating a new Character — re-uses existing clip state.
     */
    refresh() {
        this.physics = new PhysicsEngine(this.config);
        this.renderer = new Renderer(this.config);
        // Re-apply active clip so the new renderer gets the current pose on next update
        if (this.animator.activeClip) {
            const name = this.animator.activeClip.name;
            if (name) this.animator.play(name);
        }
    }

    /** How tall it is, for what goes above the head. */
    get tall() { const k = OrbitCamera.characterRenderHeight(this.config) / 160; return k * (this.renderer.skin === 'quadruped' ? Quadruped.height(this.config.meta.animal) : 164); }

    setState(newState) {
        this.physics.state = newState;

        // 'm:phone' = a move only the mannequin knows; the classic body dances.
        const own = newState.startsWith('m:');
        this.ownMove = own && this.renderer.skin !== 'classic' ? newState.slice(2) : null;
        if (own) newState = this.ownMove ? 'IDLE' : 'DANCE';

        // Map State to Clip
        let clipName = 'IDLE';
        if (newState === 'WALK') clipName = 'WALK';
        if (newState === 'RUN') clipName = 'RUN';
        if (newState.startsWith('JUMP')) clipName = 'JUMP';
        if (newState === 'WAVE') clipName = 'WAVE';
        if (newState === 'CELEBRATE' && this.animator.clips['CELEBRATE']) clipName = 'CELEBRATE';
        if (newState === 'PICKUP' && this.animator.clips['PICKUP']) clipName = 'PICKUP';
        if (newState === 'DANCE' && this.animator.clips['DANCE']) clipName = 'DANCE';

        // Anything else is a move from the library
        if (clipName === 'IDLE' && this.animator.clips[newState]) clipName = newState;

        // Crossfade?
        this.animator.play(clipName);
    }

    // Proxy for Editor compatibility
    get state() {
        return this.physics.state;
    }

    update(dt, velocity, groundHeight, rotationY = 0) {
        // 1. Update Physics (if actual physics simulation needed)
        // this.physics.step(...) 

        // 2. Update Animation
        // velocity is passed from Game.js or Physics
        this.animator.update(dt, velocity, groundHeight, rotationY);
    }

    display() {
        // 3. Render
        let pose = this.animator.pose;
        this.renderer.display(pose, { act: this.act || this.ownMove, crouch: this.crouch, onFeet: this.onFeet, step: this.step });
    }
}

if (typeof window !== 'undefined') {
    window.Character = Character;
}
