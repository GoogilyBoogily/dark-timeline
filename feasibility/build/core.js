export function validate(dataset) {
    const identifiers = new Set();
    for (const event of dataset.events) {
        if (identifiers.has(event.id))
            throw new Error(`Duplicate event ${event.id}`);
        identifiers.add(event.id);
        if (!Number.isFinite(Date.parse(event.earliest)) || !Number.isFinite(Date.parse(event.latest)) || Date.parse(event.earliest) >= Date.parse(event.latest))
            throw new Error(`Invalid interval ${event.id}`);
        if (!Number.isInteger(event.reveal) || event.reveal < 1 || !Number.isInteger(event.identityReveal) || event.identityReveal < event.reveal || !event.evidence.length)
            throw new Error(`Invalid metadata ${event.id}`);
    }
    const edgeIdentifiers = new Set();
    for (const edge of dataset.edges) {
        if (edgeIdentifiers.has(edge.id) || !identifiers.has(edge.from) || !identifiers.has(edge.to) || !Number.isInteger(edge.reveal) || edge.reveal < 1 || !edge.evidence.length || !['travel', 'cause'].includes(edge.kind))
            throw new Error(`Invalid edge ${edge.id}`);
        edgeIdentifiers.add(edge.id);
    }
}
export function project(dataset, boundary) {
    validate(dataset);
    if (!Number.isInteger(boundary) || boundary < 0)
        throw new Error('Invalid boundary');
    const visible = dataset.events.filter(event => event.reveal <= boundary);
    const identifiers = new Map(visible.map((event, index) => [event.id, `event-${index + 1}`]));
    return { boundary, events: visible.map((event, index) => ({ id: `event-${index + 1}`, label: event.label, identity: event.identityReveal <= boundary ? event.identity : `Unresolved identity ${index + 1}`, earliest: event.earliest, latest: event.latest, evidence: event.evidence })), edges: dataset.edges.filter(edge => edge.reveal <= boundary && identifiers.has(edge.from) && identifiers.has(edge.to)).map(edge => ({ from: identifiers.get(edge.from), to: identifiers.get(edge.to), kind: edge.kind, evidence: edge.evidence })) };
}
export function reachable(snapshot, start) {
    const visited = new Set();
    const pending = [start];
    while (pending.length) {
        const current = pending.pop();
        if (visited.has(current))
            continue;
        visited.add(current);
        for (const edge of snapshot.edges)
            if (edge.from === current)
                pending.push(edge.to);
    }
    return [...visited];
}
export function positions(events, compressed) {
    const dates = [...new Set(events.map(event => Date.parse(event.earliest)))].sort((first, second) => first - second);
    const minimum = dates[0] ?? 0, maximum = dates.at(-1) ?? minimum;
    return new Map(events.map(event => { const date = Date.parse(event.earliest); return [event.id, compressed ? dates.indexOf(date) / Math.max(1, dates.length - 1) : (date - minimum) / Math.max(1, maximum - minimum)]; }));
}
