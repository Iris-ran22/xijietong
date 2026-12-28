// 系解通 · 3D 查看器（S6.3 起，S6.4 通用化：颅骨 / 心脏 / 脑）：旋转/缩放/平移、点选高亮、分层显隐、搜索定位、复位
// 技术：three.js + @react-three/fiber + drei OrbitControls + DRACOLoader（解码器放 public/draco/）
import { forwardRef, Suspense, useEffect, useImperativeHandle, useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useLoader, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { publicUrl, type LayerDef, type LayerId } from './modelRegistry'

interface Item {
  mesh: THREE.Mesh
  name: string
  layer: LayerId
}

export interface ModelViewerHandle {
  /** 复位：回到初始正面视角 */
  resetView: () => void
  /** 定位到某个结构：把镜头对准它的中心 */
  focusNode: (name: string) => void
}

interface ViewerProps {
  url: string
  /** 加载器改名前后的节点名对照：GLTFLoader 清洗后的名字 → 原始节点名（与 labels 键一致） */
  aliases: Record<string, string>
  layers: LayerDef[]
  /** 节点名 → 分层 */
  classify: (name: string) => LayerId
  visible: Set<LayerId>
  /** 被用户单独隐藏（双击隐藏）的结构名集合 */
  hidden?: Set<string>
  /** 电脑端左键拖动模式：false=旋转（默认），true=平移（上下左右移动模型） */
  panMode?: boolean
  /** 穿透点击：同一位置连续点击时，依次选到被外层挡住的内层结构 */
  clickThrough?: boolean
  /** 只看选中的这一个结构（隐藏其他所有结构） */
  isolate?: boolean
  /** 选中时其余结构半透明（便于看清深层结构的位置） */
  ghost?: boolean
  selected: string | null
  onSelect: (name: string | null, meta?: { depth: number; total: number }) => void
  /** 双击某个结构（桌面鼠标双击 / 触屏快速双击） */
  onDoubleClickMesh?: (name: string) => void
  /** 模型就绪后回调（结构数量） */
  onReady?: (info: { count: number }) => void
}

interface SceneProps extends ViewerProps {
  handleRef: MutableRefObject<ModelViewerHandle | null>
}

function buildItems(scene: THREE.Object3D, layers: LayerDef[], aliases: Record<string, string>, classify: (name: string) => LayerId): Item[] {
  scene.updateMatrixWorld(true)
  const colorOf = new Map(layers.map((l) => [l.id, l.color]))
  const items: Item[] = []
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const loadedName = mesh.name || mesh.parent?.name || ''
    // GLTFLoader 会把原名存在 userData.name（若存在优先用它），否则用别名表反查
    const original = typeof mesh.userData?.name === 'string' ? mesh.userData.name : ''
    const name = original || aliases[loadedName] || loadedName
    const layer = classify(name)
    const material = new THREE.MeshStandardMaterial({
      color: colorOf.get(layer) ?? '#F1E4CC',
      roughness: 0.72,
      metalness: 0.03,
    })
    mesh.material = material
    items.push({ mesh, name, layer })
  })
  return items
}

function Scene({ url, aliases, layers, classify, visible, hidden, panMode, clickThrough, isolate, ghost, selected, onSelect, onDoubleClickMesh, onReady, handleRef }: SceneProps) {
  const { camera, gl } = useThree()
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    const draco = new DRACOLoader()
    draco.setDecoderPath(publicUrl('draco/'))
    loader.setDRACOLoader(draco)
    loader.setCrossOrigin('anonymous')
  })
  // 每次挂载都克隆一份场景：useLoader 会缓存 gltf，若直接渲染原始节点，第二次打开同一模型时场景会被“搬空”
  const root = useMemo(() => gltf.scene.clone(true), [gltf])
  const items = useMemo(() => buildItems(root, layers, aliases, classify), [root, layers, aliases, classify])

  const bounds = useMemo(() => {
    const box = new THREE.Box3()
    for (const it of items) {
      it.mesh.geometry.computeBoundingBox()
      const bb = it.mesh.geometry.boundingBox
      if (bb) box.union(bb.clone().applyMatrix4(it.mesh.matrixWorld))
    }
    const center = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3())
    const size = box.isEmpty() ? new THREE.Vector3(1, 1, 1) : box.getSize(new THREE.Vector3())
    return { center, radius: Math.max(size.length() / 2, 1e-3) }
  }, [items])

  // 初始视角：正面（略偏上），把整个模型装进画面
  const defaultPos = useMemo(() => {
    const r = bounds.radius
    return new THREE.Vector3(0, r * 0.12, r * 3.15)
  }, [bounds.radius])

  useEffect(() => {
    const c = controlsRef.current
    if (!c) return
    camera.position.copy(defaultPos)
    c.target.set(0, 0, 0)
    c.update()
    onReady?.({ count: items.length })
    // 仅在模型加载完成时做一次初始复位
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, defaultPos])

  // 点选高亮：选中结构变亮橙黄并微发光；ghost 模式下其余结构半透明
  useEffect(() => {
    const baseColor = new Map(layers.map((l) => [l.id, l.color]))
    for (const it of items) {
      const mat = it.mesh.material as THREE.MeshStandardMaterial
      if (!mat || !mat.color) continue
      if (it.name === selected) {
        mat.color.set('#FFC53D')
        mat.emissive.set('#FF8A00')
        mat.emissiveIntensity = 0.75
        mat.transparent = false
        mat.opacity = 1
        mat.depthWrite = true
      } else {
        mat.color.set(baseColor.get(it.layer) ?? '#F1E4CC')
        mat.emissive.set('#000000')
        mat.emissiveIntensity = 0
        if (selected && ghost && !isolate) {
          // 其余结构半透明，可透视看到被包在里面的结构
          mat.transparent = true
          mat.opacity = 0.12
          mat.depthWrite = false
        } else {
          mat.transparent = false
          mat.opacity = 1
          mat.depthWrite = true
          if (selected) mat.color.multiplyScalar(0.82)
        }
      }
      mat.needsUpdate = true
    }
  }, [selected, items, layers, ghost, isolate])

  // 单独看（isolate）：把镜头自动对准选中的结构；退出单独模式时恢复初始视角
  // 带结构参数进入（如从搜索/解析跳来，isolate=false）时也会自动把镜头对准并标出该结构
  const prevIsolate = useRef(false)
  const didInitFocus = useRef(false)
  useEffect(() => {
    const c = controlsRef.current
    if (!c) return
    const fit = (it: Item) => {
      it.mesh.updateWorldMatrix(true, false)
      it.mesh.geometry.computeBoundingBox()
      const bb = it.mesh.geometry.boundingBox
      if (!bb) return
      const b = bb.clone().applyMatrix4(it.mesh.matrixWorld)
      const center = b.getCenter(new THREE.Vector3())
      const r = Math.max(b.getSize(new THREE.Vector3()).length() / 2, bounds.radius * 0.1)
      const dir = camera.position.clone().sub(c.target)
      if (dir.lengthSq() < 1e-6) dir.set(0, 0.12, 1)
      dir.normalize()
      // 非单独模式下把镜头拉远一点，能看到它周围的结构
      const mul = isolate && selected ? 4.0 : 5.2
      c.target.copy(center)
      camera.position.copy(center.clone().add(dir.multiplyScalar(r * mul)))
      c.update()
    }
    if (isolate && selected) {
      const it = items.find((x) => x.name === selected)
      if (it) fit(it)
    } else if (!didInitFocus.current && selected) {
      didInitFocus.current = true
      const it = items.find((x) => x.name === selected)
      if (it) fit(it)
    } else if (prevIsolate.current && !isolate) {
      camera.position.copy(defaultPos)
      c.target.set(0, 0, 0)
      c.update()
    }
    prevIsolate.current = !!isolate
  }, [isolate, selected, items, bounds.radius, camera, defaultPos])

  // 把命令式方法交给父组件
  useImperativeHandle(
    handleRef,
    () => ({
      resetView() {
        const c = controlsRef.current
        camera.position.copy(defaultPos)
        if (c) {
          c.target.set(0, 0, 0)
          c.update()
        }
      },
      focusNode(name: string) {
        const it = items.find((x) => x.name === name)
        const c = controlsRef.current
        if (!it || !c) return
        it.mesh.updateWorldMatrix(true, false)
        it.mesh.geometry.computeBoundingBox()
        const bb = it.mesh.geometry.boundingBox
        if (!bb) return
        const b = bb.clone().applyMatrix4(it.mesh.matrixWorld)
        // mesh.matrixWorld 已包含外层“居中偏移”，直接取世界坐标中心即可
        const center = b.getCenter(new THREE.Vector3())
        const r = Math.max(b.getSize(new THREE.Vector3()).length() / 2, bounds.radius * 0.12)
        const dir = camera.position.clone().sub(c.target).normalize()
        if (dir.lengthSq() < 1e-6) dir.set(0, 0.15, 1).normalize()
        c.target.copy(center)
        camera.position.copy(center.clone().add(dir.multiplyScalar(r * 4.2)))
        c.update()
      },
    }),
    [items, bounds, camera, defaultPos],
  )

  // 穿透点击需要记录的“上一次点击位置 + 该处所有命中结构”
  const lastCycleRef = useRef<{ x: number; y: number; names: string[]; idx: number } | null>(null)
  const resolveName = (obj: THREE.Object3D) => {
    const mesh = obj as THREE.Mesh
    const original = typeof mesh.userData?.name === 'string' ? mesh.userData.name : ''
    const loaded = mesh.name || mesh.parent?.name || ''
    return original || aliases[loaded] || loaded
  }

  // 拖动结束后的 click 才当作点选（R3F 的 e.delta 是按下到抬起的像素距离）
  const handleClick = (name: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6) return
    if (hidden?.has(name)) return
    if (isolate && selected && name !== selected) return
    // 算出这个点击位置从外到内命中的全部可见结构（去重）
    const stack: string[] = []
    const hits = [...(e.intersections ?? [])].sort((a, b) => a.distance - b.distance)
    for (const h of hits) {
      const o = h.object as THREE.Mesh
      if (!o.visible) continue
      let vis = true
      let p = o.parent
      while (p) {
        if (!p.visible) { vis = false; break }
        p = p.parent
      }
      if (!vis) continue
      const nm = resolveName(o)
      if (!nm || stack.includes(nm) || hidden?.has(nm)) continue
      stack.push(nm)
    }
    let chosen = name
    let depth = 0
    const total = Math.max(1, stack.length)
    if (clickThrough && stack.length > 1) {
      const ne = e.nativeEvent as MouseEvent
      const cx = ne.clientX
      const cy = ne.clientY
      const last = lastCycleRef.current
      if (last && Math.hypot(cx - last.x, cy - last.y) < 12 && last.names.join('|') === stack.join('|')) {
        const next = (last.idx + 1) % stack.length
        last.idx = next
        chosen = stack[next]
        depth = next
      } else {
        lastCycleRef.current = { x: cx, y: cy, names: stack, idx: 0 }
        chosen = stack[0]
        depth = 0
      }
    } else if (!clickThrough) {
      lastCycleRef.current = null
    }
    if (!stack.includes(chosen) || hidden?.has(chosen)) chosen = name
    onSelect(chosen, { depth, total })
  }

  return (
    <>
      <color attach="background" args={['#F6F1FB']} />
      <ambientLight intensity={1.15} />
      <hemisphereLight args={['#ffffff', '#d9c7b8', 0.55]} />
      <directionalLight position={[2, 3, 4]} intensity={1.35} />
      <directionalLight position={[-3, -1.5, -2.5]} intensity={0.55} />
      <group position={[-bounds.center.x, -bounds.center.y, -bounds.center.z]}>
        {items.map((it) => (
          <primitive
            key={it.name}
            object={it.mesh}
            visible={(isolate && selected ? it.name === selected : visible.has(it.layer)) && !hidden?.has(it.name)}
            onClick={handleClick(it.name)}
            onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation()
              onDoubleClickMesh?.(it.name)
            }}
            onPointerOver={() => {
              gl.domElement.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              gl.domElement.style.cursor = 'grab'
            }}
          />
        ))}
      </group>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        mouseButtons={{
          LEFT: panMode ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        }}
        dampingFactor={0.09}
        rotateSpeed={0.85}
        zoomSpeed={0.9}
        panSpeed={0.8}
        minDistance={bounds.radius * 0.03}
        maxDistance={bounds.radius * 9}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
    </>
  )
}

interface ModelViewerProps extends ViewerProps {
  onReady?: (info: { count: number }) => void
}

const ModelViewer = forwardRef<ModelViewerHandle, ModelViewerProps>(function ModelViewer(
  { url, aliases, layers, classify, visible, hidden, panMode, clickThrough, isolate, ghost, selected, onSelect, onDoubleClickMesh, onReady },
  ref,
) {
  const handleRef = useRef<ModelViewerHandle | null>(null)
  useImperativeHandle(ref, () => ({
    resetView: () => handleRef.current?.resetView(),
    focusNode: (name: string) => handleRef.current?.focusNode(name),
  }))
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 32, near: 0.004, far: 60, position: [0, 0.02, 0.5] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.style.touchAction = 'none'
        gl.domElement.style.cursor = 'grab'
        // 阻止右键菜单，保证右键拖动平移不被浏览器菜单打断
        gl.domElement.addEventListener('contextmenu', (e) => e.preventDefault())
      }}
      onPointerMissed={() => onSelect(null)}
    >
      <Suspense fallback={null}>
        <Scene
          url={url}
          aliases={aliases}
          layers={layers}
          classify={classify}
          visible={visible}
          hidden={hidden}
          panMode={panMode}
          clickThrough={clickThrough}
          isolate={isolate}
          ghost={ghost}
          selected={selected}
          onSelect={onSelect}
          onDoubleClickMesh={onDoubleClickMesh}
          onReady={onReady}
          handleRef={handleRef}
        />
      </Suspense>
    </Canvas>
  )
})

export default ModelViewer
