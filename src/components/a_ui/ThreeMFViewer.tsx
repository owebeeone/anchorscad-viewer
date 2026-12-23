
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Stage, ArcballControls, GizmoHelper, GizmoViewport } from '@react-three/drei';
import { ThreeMFLoader, type ArcballControls as Arcball } from 'three-stdlib';
import { Suspense, useRef, useLayoutEffect, useState } from 'react';
import { fitCenteredCamera, previewCamera } from './fitCenteredCamera';
import ViewerControls from './ViewerControls';
import { useGripSetter } from '@owebeeone/grip-react';
import { MODEL_LOAD_ERROR_TAP } from '../../grips';
import ErrorBoundary from '../ErrorBoundary';

function ThreeMFModel({ url }: { url: string }) {
    const scene = useLoader(ThreeMFLoader, url);
    const [radius, setRadius] = useState(0);
    
    // Normalize materials to reduce specular tinting and disable tone mapping
    // for closer color parity with the PNG preview
    useLayoutEffect(() => {
        scene.traverse((obj: any) => {
            const mat = obj?.material;
            const apply = (m: any) => {
                if (!m) return;
                if (typeof m.metalness === 'number') m.metalness = 0;
                if (typeof m.roughness === 'number') m.roughness = 1;
                if ('toneMapped' in m) m.toneMapped = false;
            };
            if (Array.isArray(mat)) mat.forEach(apply); else apply(mat);
        });
    }, [scene]);

    // Mount Stage only after the loader resolves. Center supplies the real
    // radius and moves the model to the origin before we frame it.
    const { camera, size, invalidate } = useThree();
    const controls = useThree(state => state.controls) as Arcball | null;
    useLayoutEffect(() => {
        if (!(camera instanceof THREE.PerspectiveCamera) || !controls) return;
        if (!fitCenteredCamera(camera, radius, size.width, size.height)) return;
        controls.target.set(0, 0, 0);
        controls.update();
        invalidate();
    }, [camera, controls, radius, size.width, size.height, invalidate]);

    return (
        <Stage adjustCamera={false} center={{ onCentered: ({ boundingSphere }) => setRadius(boundingSphere.radius) }}
               environment={null} intensity={1.0} shadows={{ type: 'contact', opacity: 0.2, blur: 2 }}>
            <primitive object={scene} />
        </Stage>
    );
}

export default function ThreeMFViewer({ threeMfPath, pngPath }: { threeMfPath: string; pngPath?: string }) {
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
            if (!canvas) return;
            // Force a fresh frame before reading pixels
            invalidateRef.current?.();
            requestAnimationFrame(() => {
                const url = canvas.toDataURL('image/png');
                const a = document.createElement('a');
                a.href = url;
                const fileName = (() => {
                    if (!pngPath) return '3mf_snap.png';
                    const base = pngPath.split('/').pop() || 'image.png';
                    if (/\.png$/i.test(base)) return base.replace(/\.png$/i, '.3mf_snap.png');
                    return `${base}.3mf_snap.png`;
                })();
                a.download = fileName;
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
            a.href = threeMfPath;
            const name = (threeMfPath.split('/').pop() || 'model.3mf').replace(/\/+$/, '');
            a.download = /\.(3mf|f3mf)$/i.test(name) ? name : `${name}.3mf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (e) {
            console.error('Failed to download 3MF:', e);
        }
    };

    return (
        <div className="relative h-full w-full">
            <ErrorBoundary
                resetKey={threeMfPath}
                onCatch={(error) => setLoadError(`3MF Viewer Error: ${error.message}`)}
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
                    <ambientLight intensity={0.5} color={0xafffff} />
                    <directionalLight 
                        position={[5, 5, 5]} 
                        intensity={2.3} 
                        color={0xafffff}
                        castShadow
                    />
                    <directionalLight 
                        position={[-3, -3, 2]} 
                        intensity={3.6} 
                        color={0xa0c0af}
                    />

                    <Suspense fallback={null}>
                        {threeMfPath && <ThreeMFModel key={threeMfPath} url={threeMfPath} />}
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
                saveFileTitle="Download 3MF file"
                snapshotTitle="Download snapshot PNG"
            />
        </div>
    );
}