import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { ArcballControls, GizmoHelper, GizmoViewport } from '@react-three/drei';
import { fitCenteredCamera, previewCamera } from './fitCenteredCamera';
import { STLLoader, type ArcballControls as Arcball } from 'three-stdlib';
import { Suspense, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import ViewerControls from './ViewerControls';
import { useGripSetter } from '@owebeeone/grip-react';
import { MODEL_LOAD_ERROR_TAP } from '../../grips';
import ErrorBoundary from '../ErrorBoundary';

function StlModel({ url }: { url: string }) {
    console.log('StlModel: Loading STL from URL:', url);
    const geometry = useLoader(STLLoader, url);
    console.log('StlModel: Successfully loaded geometry:', geometry);
    const { camera, size, invalidate } = useThree();
    const controls = useThree(state => state.controls) as Arcball | null;

    useLayoutEffect(() => {
        if (!(camera instanceof THREE.PerspectiveCamera) || !controls) return;
        geometry.computeBoundingSphere();
        const sphere = geometry.boundingSphere;
        if (!sphere || !fitCenteredCamera(camera, sphere.radius, size.width, size.height, sphere.center)) return;
        controls.target.copy(sphere.center);
        controls.update();
        invalidate();
    }, [geometry, camera, controls, size.width, size.height, invalidate]);
    return (
        <mesh geometry={geometry}>
            <meshStandardMaterial color="#b8a60b" />
        </mesh>
    );
}

export default function ThreeDViewer({ stlPath, pngPath }: { stlPath: string; pngPath?: string }) {
    const glRef = useRef<any>(null);
    const invalidateRef = useRef<(() => void) | null>(null);
    const setLoadError = useGripSetter(MODEL_LOAD_ERROR_TAP);

    useLayoutEffect(() => {
        // Force recompute on path or container resize to avoid stale camera fit
        const tick = () => window.dispatchEvent(new Event('resize'));
        const t = window.setTimeout(tick, 50);
        return () => window.clearTimeout(t);
    }, [stlPath]);

    const handleCreated = ({ gl, invalidate }: any) => {
        glRef.current = gl;
        invalidateRef.current = invalidate;
        const canvas: HTMLCanvasElement = gl.domElement;

        const onLost = (e: React.SyntheticEvent<HTMLCanvasElement, WebGLContextEvent>) => {
            e.preventDefault();
            console.warn("WebGL context lost.");
            setLoadError("WebGL context lost. Please wait for it to restore.");
        };

        const onRestored = () => {
            console.info("WebGL context restored.");
            setLoadError(undefined); // Clear error
            invalidate();
        };

        canvas.addEventListener('webglcontextlost', onLost as any, false);
        canvas.addEventListener('webglcontextrestored', onRestored as any, false);
    };

    const handleSnapshot = () => {
        try {
            const canvas = glRef.current?.domElement as HTMLCanvasElement | undefined;
            if (!canvas) return;
            // Ensure a fresh frame before capturing
            invalidateRef.current?.();
            requestAnimationFrame(() => {
                const url = canvas.toDataURL('image/png');
                const a = document.createElement('a');
                a.href = url;
                const fileName = (() => {
                    if (!pngPath) return 'stl_snap.png';
                    const base = pngPath.split('/').pop() || 'image.png';
                    if (/\.png$/i.test(base)) return base.replace(/\.png$/i, '.stl_snap.png');
                    return `${base}.stl_snap.png`;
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
            a.href = stlPath;
            const name = (stlPath.split('/').pop() || 'model.stl').replace(/\/+$/, '');
            a.download = /\.stl$/i.test(name) ? name : `${name}.stl`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (e) {
            console.error('Failed to download STL:', e);
        }
    };
    return (
        <div className="relative h-full w-full">
            <ErrorBoundary
                resetKey={stlPath}
                onCatch={(error) => setLoadError(`3D Viewer Error: ${error.message}`)}
                onReset={() => setLoadError(undefined)}
            >
                <Canvas
                    camera={previewCamera}
                    gl={{ preserveDrawingBuffer: true }}
                    onCreated={handleCreated}
                    frameloop="demand"
                >
                    <ambientLight intensity={0.5} color={0xffffff} />
                    <directionalLight 
                        position={[5, 5, 5]} 
                        intensity={2.3} 
                        color={0xffffff}
                        castShadow
                    />
                    <directionalLight 
                        position={[-3, -3, 2]} 
                        intensity={4.6} 
                        color={0xc0c00f}
                    />
                    <Suspense fallback={null}>
                        {stlPath && <StlModel key={stlPath} url={stlPath} />}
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
                saveFileTitle="Download STL file"
                snapshotTitle="Download snapshot PNG"
            />
        </div>
    );
}
