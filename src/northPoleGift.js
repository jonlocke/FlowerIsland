import * as T from 'three';

export const NORTH_POLE_GIFT = {
  name: 'North Pole Snow Globe',
  description: 'A Christmas surprise from Vader, with a tiny fir tree inside.',
};

function box(parent, color, dimensions, position) {
  const mesh = new T.Mesh(new T.BoxGeometry(...dimensions), new T.MeshStandardMaterial({ color }));
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

export function createNorthPoleGift() {
  const group = new T.Group();
  group.name = 'north-pole-gift';
  group.visible = false;
  const parcel = new T.Group();
  box(parcel, 0xc13442, [0.48, 0.33, 0.37], [0, 0.165, 0]);
  box(parcel, 0xffd472, [0.075, 0.345, 0.38], [0, 0.17, 0]);
  box(parcel, 0xffd472, [0.49, 0.345, 0.075], [0, 0.17, 0]);
  box(parcel, 0xf4bf47, [0.19, 0.065, 0.13], [0, 0.365, 0]);

  const globe = new T.Group();
  const glass = new T.Mesh(new T.SphereGeometry(0.205, 20, 14), new T.MeshStandardMaterial({
    color: 0xb8e8ff, transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.16,
  }));
  glass.position.y = 0.27;
  const base = new T.Mesh(new T.CylinderGeometry(0.21, 0.24, 0.105, 16), new T.MeshStandardMaterial({ color: 0xb02b3d }));
  base.position.y = 0.0525;
  const fir = new T.Mesh(new T.ConeGeometry(0.108, 0.225, 10), new T.MeshStandardMaterial({ color: 0x388457 }));
  fir.position.y = 0.25;
  const snow = new T.Mesh(new T.SphereGeometry(0.145, 16, 10), new T.MeshStandardMaterial({ color: 0xf4faff }));
  snow.position.y = 0.132;
  snow.scale.y = 0.22;
  globe.add(base, snow, fir, glass);
  group.add(parcel, globe);
  return {
    group,
    show(opened) {
      group.visible = true;
      parcel.visible = !opened;
      globe.visible = opened;
    },
  };
}
