import { positions } from './core.js';
const element = (id) => { const found = document.getElementById(id); if (!found)
    throw new Error(`Missing ${id}`); return found; };
const fixture = element('fixture'), boundary = element('boundary'), scale = element('scale'), graph = element('graph'), details = element('details'), status = element('status');
let snapshot;
let requestGeneration = 0;
const namespace = 'http://www.w3.org/2000/svg';
function render() {
    if (!snapshot)
        return;
    graph.replaceChildren();
    details.replaceChildren();
    const coordinates = positions(snapshot.events, scale.value === 'compressed');
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('viewBox', `0 0 900 ${Math.max(220, snapshot.events.length * 88 + 50)}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Timeline with directed connections; equivalent event and connection list follows');
    const points = new Map(snapshot.events.map((event, index) => [event.id, { x: 90 + 720 * (coordinates.get(event.id) ?? 0), y: 55 + index * 88 }]));
    const defs = document.createElementNS(namespace, 'defs');
    const marker = document.createElementNS(namespace, 'marker');
    for (const [key, value] of Object.entries({ id: 'arrow', markerWidth: '8', markerHeight: '8', refX: '7', refY: '4', orient: 'auto' }))
        marker.setAttribute(key, value);
    const arrow = document.createElementNS(namespace, 'path');
    arrow.setAttribute('d', 'M0 0 L8 4 L0 8Z');
    arrow.setAttribute('fill', '#d3b675');
    marker.append(arrow);
    defs.append(marker);
    svg.append(defs);
    for (const edge of snapshot.edges) {
        const from = points.get(edge.from), to = points.get(edge.to);
        const path = document.createElementNS(namespace, 'path');
        path.setAttribute('d', `M${from.x} ${from.y} C${from.x} ${(from.y + to.y) / 2} ${to.x} ${(from.y + to.y) / 2} ${to.x} ${to.y}`);
        path.setAttribute('stroke', '#d3b675');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('marker-end', 'url(#arrow)');
        if (edge.kind === 'cause')
            path.setAttribute('stroke-dasharray', '5 5');
        svg.append(path);
    }
    for (const event of snapshot.events) {
        const point = points.get(event.id);
        const circle = document.createElementNS(namespace, 'circle');
        circle.setAttribute('cx', String(point.x));
        circle.setAttribute('cy', String(point.y));
        circle.setAttribute('r', '7');
        circle.setAttribute('fill', '#d3b675');
        svg.append(circle);
        const text = document.createElementNS(namespace, 'text');
        text.setAttribute('x', String(point.x));
        text.setAttribute('y', String(point.y - 14));
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('fill', '#eee');
        text.textContent = event.earliest;
        svg.append(text);
        const paragraph = document.createElement('p');
        paragraph.textContent = `${event.label} · ${event.identity} · ${event.earliest} to ${event.latest} (exclusive) · ${event.evidence.join(', ')}`;
        details.append(paragraph);
    }
    for (const edge of snapshot.edges) {
        const paragraph = document.createElement('p');
        paragraph.textContent = `${edge.kind}: ${snapshot.events.find(event => event.id === edge.from)?.label} → ${snapshot.events.find(event => event.id === edge.to)?.label}`;
        details.append(paragraph);
    }
    graph.append(svg);
    status.textContent = `${snapshot.events.length} visible events, ${snapshot.edges.length} visible connections`;
}
async function load() { const generation = ++requestGeneration; snapshot = undefined; graph.replaceChildren(); details.replaceChildren(); status.textContent = 'Loading selected snapshot'; try {
    const response = await fetch(`bundles/${fixture.value}/${boundary.value}.json`);
    if (!response.ok)
        throw new Error(`HTTP ${response.status}`);
    const result = await response.json();
    if (generation !== requestGeneration)
        return;
    snapshot = result;
    render();
}
catch (error) {
    if (generation === requestGeneration)
        status.textContent = String(error);
    throw error;
} }
fixture.addEventListener('change', () => { void load(); });
boundary.addEventListener('change', () => { void load(); });
scale.addEventListener('change', render);
void load();
