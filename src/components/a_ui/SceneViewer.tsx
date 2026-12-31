
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Stage, ArcballControls, GizmoHelper, GizmoViewport } from '@react-three/drei';
import { GLTFLoader, type ArcballControls as Arcball } from 'three-stdlib';
import { Suspense, useRef, useLayoutEffect, useState } from 'react';
import { fitCenteredCamera, previewCamera } from './fitCenteredCamera';
import { PreviewThreeMFLoader } from './PreviewThreeMFLoader';
import { applyGlbDepth } from './glbDepth';
import ViewerControls from './ViewerControls';
import { useGripSetter } from '@owebeeone/grip-react';
import { MODEL_LOAD_ERROR_TAP } from '../../grips';
import ErrorBoundary from '../ErrorBoundary';

function ThreeMFModel({ url }: { url: string }) {
    const scene = useLoader(PreviewThreeMFLoader, url);

    
    // Normalize materials to reduce specular tinting and disable tone mapping
    // for closer color parity with the PNG preview
    useLayoutEffect(() => {
        scene.traverse((obj: any) => {
            const mat = obj?.material;
            const apply = (m: any) => {
                if (!m) { return; }
                if (typeof m.metalness === 'number') { m.metalness = 0; }
                if (typeof m.roughness === 'number') { m.roughness = 1; }
                if ('toneMapped' in m) { m.toneMapped = false; }
            };
            if (Array.isArray(mat)) { mat.forEach(apply); } else { apply(mat); }
        });
    }, [scene]);

    return <FittedScene><primitive object={scene} /></FittedScene>;
}

function GlbModel({ url }: { url: string }) {
    const { scene } = useLoader(GLTFLoader, url);
    useLayoutEffect(() => applyGlbDepth(scene), [scene]);
    // Undo the exporter's Y-up metres without modifying cached nodes or split normals.
    return (
        <FittedScene>
            <group rotation-x={Math.PI / 2} scale={1000}>
                <primitive object={scene} />
            </group>
        </FittedScene>
    );
}

function FittedScene({ children }: { children: React.ReactNode }) {
    const [radius, setRadius] = useState(0);
    // Mount Stage only after the loader resolves. Center supplies the real
    // radius and moves the model to the origin before we frame it.
    const { camera, size, invalidate } = useThree();
    const controls = useThree(state => state.controls) as Arcball | null;
    useLayoutEffect(() => {
        if (!(camera instanceof THREE.PerspectiveCamera) || !controls) { return; }
        if (!fitCenteredCamera(camera, radius, size.width, size.height)) { return; }
        controls.target.set(0, 0, 0);
        controls.update();
        invalidate();
    }, [camera, controls, radius, size.width, size.height, invalidate]);

    return (
        <Stage adjustCamera={false} center={{ onCentered: ({ boundingSphere }) => setRadius(boundingSphere.radius) }}
               environment={null} intensity={1.0} shadows={{ type: 'contact', opacity: 0.2, blur: 2 }}>
            {children}
        </Stage>
    );
}

type SceneProps = { url: string; format: '3MF' | 'GLB'; pngPath?: string };

export default function SceneViewer({ url, format, pngPath }: SceneProps) {
    const glb = format === 'GLB';
    const extension = format.toLowerCase();
    const glRef = useRef<any>(null);
    const invalidateRef = useRef<(() => void) | null>(null);
    const setLoadError = useGripSetter(MODEL_LOAD_ERROR_TAP);

    const handleCreated = ({ gl, invalidate }: any) => {
        const canvas: HTMLCanvasElement = gl.domElement;
        glRef.current = gl;
        invalidateRef.current = invalidate;
        // Ensure color space and disable tone mapping to better match PNGs
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.NoToneMapping;
        const onLost = (e: React.SyntheticEvent<HTMLCanvasElement, WebGLContextEvent>) => {
            // Allow the context to restore automatically
            e.preventDefault();
            console.warn("WebGL context lost.");
            setLoadError("WebGL context lost. Please wait for it to restore.");
        };
        const onRestored = () => {
            console.info("WebGL context restored.");
            setLoadError(undefined); // Clear error
            // Trigger a render after restoration
            invalidate();
        };
        canvas.addEventListener('webglcontextlost', onLost as any, false);
        canvas.addEventListener('webglcontextrestored', onRestored as any, false);
    };

    const handleSnapshot = () => {
        try {
            const canvas = glRef.current?.domElement as HTMLCanvasElement | undefined;
            if (!canvas) { return; }
            // Force a fresh frame before reading pixels
            invalidateRef.current?.();
            requestAnimationFrame(() => {
                const url = canvas.toDataURL('image/png');
                const a = document.createElement('a');
                a.href = url;
                const stem = pngPath?.split('/').pop()?.replace(/\.png$/i, '');
                a.download = (stem ? stem + '.' : '') + extension + '_snap.png';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            });
        } catch (e) {
            console.error('Failed to capture canvas:', e);
        }
    };
    const handleSaveFile = () => {
        try {
            const a = document.createElement('a');
            a.href = url;
            a.download = url.split('/').pop()?.split(/[?#]/)[0] || 'model.' + extension;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (e) {
            console.error('Failed to download ' + format + ':', e);
        }
    };

    return (
        <div className="relative h-full w-full">
            <ErrorBoundary
                resetKey={url}
                onCatch={(error) => setLoadError(`${format} Viewer Error: ${error.message}`)}
                onReset={() => setLoadError(undefined)}
            >
                {/* Add the flat prop here to disable tone mapping */}
                <Canvas
                    flat
                    dpr={[1, 1.5]}
                    frameloop="demand"
                    gl={{ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
                    onCreated={handleCreated}
                    camera={previewCamera}
                >
                    <ambientLight intensity={glb ? 0.4 : 0.5} color={glb ? 0xffffff : 0xafffff} />
                    <directionalLight 
                        position={[5, 5, 5]} 
                        intensity={glb ? 1.5 : 2.3}
                        color={glb ? 0xffffff : 0xafffff}
                        castShadow
                    />
                    <directionalLight 
                        position={[-3, -3, 2]} 
                        intensity={glb ? 1.9 : 3.6}
                        color={glb ? 0xffffff : 0xa0c0af}
                    />

                    <Suspense fallback={null}>
                        {format === 'GLB' ? <GlbModel url={url} /> : <ThreeMFModel url={url} />}
                    </Suspense>
                    <ArcballControls makeDefault enablePan />
                    <GizmoHelper alignment="bottom-left" margin={[80, 80]}>
                        <GizmoViewport axisColors={["#ff3653", "#8adb00", "#2c8fff"]} labelColor="white" />
                    </GizmoHelper>
                </Canvas>
            </ErrorBoundary>
            <ViewerControls
                handleSaveFile={handleSaveFile}
                handleSnapshot={handleSnapshot}
                saveFileTitle={`Download ${format} file`}
                snapshotTitle="Download snapshot PNG"
            />
        </div>
    );
}