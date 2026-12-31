export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function moveToward(position, target, maxDistance) {
  const distance = distanceBetween(position, target);
  if (!distance || maxDistance <= 0) {
    return { x: position.x, y: position.y, arrived: distance === 0 };
  }
  const ratio = Math.min(1, maxDistance / distance);
  return {
    x: position.x + (target.x - position.x) * ratio,
    y: position.y + (target.y - position.y) * ratio,
    arrived: ratio === 1
  };
}

export function clampToMap(position) {
  return {
    x: Math.max(20, Math.min(980, position.x)),
    y: Math.max(20, Math.min(680, position.y))
  };
}

export function findNearest(position, items, radius) {
  let nearest = null;
  for (const item of items) {
    const distance = distanceBetween(position, item);
    if (distance <= radius && (!nearest || distance < nearest.distance)) {
      nearest = { id: item.id, item, distance };
    }
  }
  return nearest;
}
