export const MEADOWS = [
  { id: 'poppy', name: 'Poppy Meadow', x: 5, z: -34, radius: 10, color: 0xbd4539 },
  { id: 'bluebell', name: 'Bluebell Wood', x: 39, z: -43, radius: 11, color: 0x6d76ca },
  { id: 'sunflower', name: 'Sunflower Field', x: -11, z: -65, radius: 13, color: 0xdfa332 },
  { id: 'daisy', name: 'Daisy Lawn', x: 38, z: -73, radius: 13, color: 0xf6e6bf },
  { id: 'rose', name: 'Secret Meadow', x: -26, z: -94, radius: 15, color: 0xa29056 },
];

export function meadowAt(x, z) {
  return MEADOWS.find(meadow => (x - meadow.x) ** 2 + (z - meadow.z) ** 2 < meadow.radius ** 2);
}
