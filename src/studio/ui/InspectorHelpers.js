// src/studio/ui/InspectorHelpers.js
// Generic inspector widget factories.
// Each function appends a UI row into `container` and returns the root element.
// No Modeller-specific state — safe to reuse across any studio inspector panel.

const InspectorHelpers = (() => {

    function sectionHeader(container, text) {
        const h = document.createElement('div');
        h.innerText = text;
        h.style.cssText = 'color:var(--c-text-dim);font-size:12px;margin-top:16px;margin-bottom:6px;';
        container.appendChild(h);
        return h;
    }

    function colorInput(container, label, value, onChange) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;margin-bottom:5px;justify-content:space-between;';

        const lbl = document.createElement('label');
        lbl.innerText = label;
        lbl.style.cssText = 'font-size:11px;color:var(--c-text-dim);';
        row.appendChild(lbl);

        const inp = document.createElement('input');
        inp.type = 'color'; inp.value = value;
        inp.style.cssText = 'border:none;width:40px;height:20px;cursor:pointer;';
        inp.oninput = (e) => onChange(e.target.value);
        row.appendChild(inp);

        container.appendChild(row);
        return row;
    }

    function checkbox(container, label, value, onChange) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;margin-bottom:5px;';

        const inp = document.createElement('input');
        inp.type = 'checkbox'; inp.checked = value;
        inp.style.marginRight = '8px';
        inp.onchange = (e) => onChange(e.target.checked);
        row.appendChild(inp);

        const lbl = document.createElement('label');
        lbl.innerText = label;
        lbl.style.cssText = 'font-size:11px;color:var(--c-text-dim);';
        row.appendChild(lbl);

        container.appendChild(row);
        return row;
    }

    function slider(container, label, value, min, max, step, onChange) {
        const row = document.createElement('div');
        row.style.marginBottom = '5px';

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;';

        const lbl = document.createElement('span');
        lbl.innerText = label;
        lbl.style.cssText = 'font-size:11px;color:var(--c-text-dim);';
        top.appendChild(lbl);

        const valDisp = document.createElement('span');
        valDisp.innerText = value;
        valDisp.style.cssText = 'font-size:11px;color:var(--c-text);';
        top.appendChild(valDisp);
        row.appendChild(top);

        const inp = document.createElement('input');
        inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = value;
        inp.style.width = '100%';
        inp.oninput = (e) => { const v = parseFloat(e.target.value); valDisp.innerText = v; onChange(v); };
        row.appendChild(inp);

        container.appendChild(row);
        return row;
    }

    /**
     * XYZ vector row with number inputs and drag-to-scrub on axis labels.
     * Rotation values are stored in radians but displayed in degrees.
     */
    function vectorInput(container, label, vec, onChange, step = 1) {
        const group = document.createElement('div');
        group.className = 'prop-group';

        const lbl = document.createElement('div');
        lbl.className = 'prop-label'; lbl.innerText = label;
        group.appendChild(lbl);

        const row = document.createElement('div');
        row.className = 'prop-row';
        row.style.cssText = 'display:flex;gap:5px;';

        ['x', 'y', 'z'].forEach((axis) => {
            const wrap = document.createElement('div');
            wrap.style.cssText = 'flex:1;display:flex;align-items:center;';

            const axLbl = document.createElement('span');
            axLbl.innerText = axis.toUpperCase();
            axLbl.style.cssText = `font-size:9px;width:10px;margin-right:5px;cursor:ew-resize;color:${axis === 'x' ? '#f55' : axis === 'y' ? '#5f5' : '#55f'};`;
            wrap.appendChild(axLbl);

            const inp = document.createElement('input');
            inp.type = 'number';
            inp.className = 'input-box';
            inp.style.width = '100%';

            let displayVal = vec[axis] || 0;
            if (label === 'Rotation') displayVal = displayVal * 180 / Math.PI;
            inp.value = displayVal.toFixed(2);
            inp.step = step;

            inp.oninput = (e) => {
                const val = parseFloat(e.target.value);
                if (label === 'Rotation') onChange(axis, val * Math.PI / 180);
                else onChange(axis, val);
            };

            // Drag-to-scrub on axis label
            axLbl.onmousedown = (e) => {
                e.preventDefault();
                const startX  = e.clientX;
                const startVal = parseFloat(inp.value);
                const s = label === 'Rotation' ? 1 : label === 'Scale' ? 0.1 : step || 1;

                const onMove = (em) => {
                    const newVal = startVal + (em.clientX - startX) * s;
                    inp.value = newVal.toFixed(2);
                    if (label === 'Rotation') onChange(axis, newVal * Math.PI / 180);
                    else onChange(axis, newVal);
                };
                const onUp = () => {
                    document.removeEventListener('mousemove', onMove);
                    document.removeEventListener('mouseup', onUp);
                };
                document.addEventListener('mousemove', onMove);
                document.addEventListener('mouseup', onUp);
            };

            wrap.appendChild(inp);
            row.appendChild(wrap);
        });

        group.appendChild(row);
        container.appendChild(group);
        return group;
    }

    return { sectionHeader, colorInput, checkbox, slider, vectorInput };
})();

if (typeof window !== 'undefined') window.InspectorHelpers = InspectorHelpers;
