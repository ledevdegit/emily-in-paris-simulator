function shiftDate(date, offset) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

export function formatDepartureTime(seconds) {
  const normalized = ((seconds % 86400) + 86400) % 86400;
  const hours = Math.floor(normalized / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function getUpcomingDepartures(network, service, groupId, date, limit = 6, nowSeconds = 0) {
  const departures = [];

  for (const offset of [-1, 0, 1]) {
    const serviceDate = shiftDate(date, offset);
    const serviceIds = new Set(service.calendar[serviceDate] ?? []);
    if (!serviceIds.size) continue;

    for (const [start, serviceId, patternIndex] of service.runs) {
      if (!serviceIds.has(serviceId)) continue;
      const pattern = service.patterns[patternIndex];
      if (!pattern) continue;
      const [routeIndex, times] = pattern;
      const route = network.routes[routeIndex];
      if (!route) continue;
      const destination = network.stops[route.stops.at(-1)]?.name ?? '';

      for (let index = 0; index < route.stops.length - 1; index += 1) {
        const stop = network.stops[route.stops[index]];
        if (stop.group !== groupId) continue;
        const departure = start + offset * 86400 + times[index * 2 + 1];
        if (departure < nowSeconds) continue;
        departures.push({ line: route.line, destination, departure, routeIndex, index });
      }
    }
  }

  departures.sort((a, b) => a.departure - b.departure);
  return departures.slice(0, limit);
}

export async function loadMetroSchedule() {
  const [networkResponse, serviceResponse] = await Promise.all([
    fetch('data/network.json'),
    fetch('data/service.json')
  ]);
  if (!networkResponse.ok || !serviceResponse.ok) throw new Error('Schedule data unavailable');
  const [network, service] = await Promise.all([networkResponse.json(), serviceResponse.json()]);
  return { network, service };
}
