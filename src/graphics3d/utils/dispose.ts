import type { Material, Object3D, Texture, BufferGeometry } from 'three';

interface Renderable {
	geometry?: BufferGeometry;
	material?: Material | Material[];
	dispose?: () => void;
}

function isTexture(value: unknown): value is Texture {
	return !!value && (value as Texture).isTexture === true;
}

function disposeMaterial(material: Material, disposed: Set<object>) {
	if (disposed.has(material)) return;
	disposed.add(material);
	//textures are either material properties (map, alphaMap...) or shader uniforms
	const values: unknown[] = Object.values(material);
	const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
	if (uniforms) Object.values(uniforms).forEach(uniform => values.push(uniform && uniform.value));
	values.forEach((value) => {
		if (isTexture(value) && !disposed.has(value)) {
			disposed.add(value);
			value.dispose();
		}
	});
	material.dispose();
}

/**
 Frees the GPU resources (geometries, materials, textures) of objects and all their descendants.
 three.js never frees them by itself: without this, each scenario's resources stay in memory after it is replaced.
 */
export function disposeObjects(objects: (Object3D | null | undefined)[], disposed = new Set<object>()) {
	objects.forEach((root) => {
		if (!root) return;
		root.traverse((obj) => {
			const renderable = obj as Object3D & Renderable;
			if (renderable.geometry && !disposed.has(renderable.geometry)) {
				disposed.add(renderable.geometry);
				renderable.geometry.dispose();
			}
			const { material } = renderable;
			if (material) (Array.isArray(material) ? material : [material]).forEach(m => disposeMaterial(m, disposed));
			//objects that manage their own resources (e.g. three's Lensflare)
			if (typeof renderable.dispose === 'function' && !disposed.has(obj)) {
				disposed.add(obj);
				renderable.dispose();
			}
		});
	});
	return disposed;
}
