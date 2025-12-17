const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 100000);

// Renderer
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// Post-processing (Corona effect)
const composer = new THREE.EffectComposer(renderer);

// 1. RenderPass: Vẽ scene gốc
const renderPass = new THREE.RenderPass(scene, camera);
composer.addPass(renderPass);

// 2. UnrealBloomPass: Tạo hiệu ứng phát sáng (Bloom)
const bloomPass = new THREE.UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.4, // Strength (Cường độ phát sáng ban đầu: 0.8)
    0.5, // Radius (Bán kính làm mờ: 0.5)
    0.1  // Threshold (Ngưỡng sáng: Chỉ vật thể sáng hơn 0.1 mới phát sáng)
);
composer.addPass(bloomPass);

// Vị trí camera ban đầu
camera.position.set(0, 400, 500);

// Thêm điều khiển camera (OrbitControls)
const controls = new THREE.OrbitControls(camera, renderer.domElement);

// Điểm sáng (PointLight) đặt ở vị trí Mặt Trời
const pointLight = new THREE.PointLight(0xFFFFFF, 2, 50000); // Màu trắng, cường độ 2, phạm vi 50000
scene.add(pointLight);
pointLight.castShadow = true;
// Cấu hình Camera bóng của PointLight (PointLight Shadow Camera là PerspectiveCamera)
pointLight.shadow.mapSize.width = 4096;  // Tăng độ phân giải bóng
pointLight.shadow.mapSize.height = 4096;
pointLight.shadow.radius = 4;            // Tăng Bán Kính Làm Mềm Bóng (Radius): PCFSoftShadowMap sử dụng radius để làm mờ các cạnh bóng
pointLight.shadow.camera.near = 1;       // Bắt đầu tính toán bóng từ 1 unit
pointLight.shadow.camera.far = 1000;     // Phạm vi bóng (Cần đủ lớn để bao phủ quỹ đạo Trái Đất)
// Góc FOV (Field of View) mặc định là 90 độ, đủ để bao phủ các hướng

// Ambient Light
const ambientLight = new THREE.AmbientLight(0xFFFFFF, 0.7);
scene.add(ambientLight);

// Texture Loader để tải hình ảnh bề mặt
const textureLoader = new THREE.TextureLoader();


// Khởi tạo mặt trời
const sunGeometry = new THREE.SphereGeometry(10, 32, 32);
const sunMaterial = new THREE.MeshLambertMaterial({
    map: textureLoader.load('./textures/sun.jpg'),
    // Màu phát sáng tự thân
    emissive: 0xffffee, 
    // Cường độ phát sáng ban đầu
    emissiveIntensity: 0.225
});
const sun = new THREE.Mesh(sunGeometry, sunMaterial);
scene.add(sun);


// -----------Thêm background------------------------------------------------
const backgroundTexture = textureLoader.load('./textures/milky_way.jpg');

// Tạo Geometry (Hình cầu rất lớn)
// Bán kính lớn (500) để đảm bảo bao quanh tất cả các hành tinh.
const skyGeometry = new THREE.SphereGeometry(5000, 60, 40); 

// Tạo Material
const skyMaterial = new THREE.MeshBasicMaterial({
    map: backgroundTexture,
    // Lật ngược bề mặt (side: THREE.BackSide)
    // để texture được áp dụng lên mặt trong của hình cầu.
    side: THREE.BackSide,
    // Màu mặc định: 0xFFFFFF (trắng), cường độ 1.0
    color: new THREE.Color(1.0, 1.0, 1.0)
});

// Tạo Mesh và Thêm vào Scene
const skybox = new THREE.Mesh(skyGeometry, skyMaterial);

// Để khối cầu không bị quay cùng với các hành tinh khác, 
// ta đặt nó ở vị trí cố định (0, 0, 0).
scene.add(skybox);
// --------------------------------------------------------------------------

// Thêm biến tham chiếu vùng chứa nhãn
const labelContainer = document.getElementById('label-container');

function createPlanet(size, texturePath, name, orbitalSpeed, selfRotationSpeed, 
                      semiMajorAxis, eccentricity, inclinationDeg) {
    
    const geometry = new THREE.SphereGeometry(size, 128, 128);
    const material = new THREE.MeshPhongMaterial({
        map: textureLoader.load(texturePath)
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    if (name === 'Earth') {
        // Chỉ Trái Đất mới đổ bóng (để tạo Nguyệt Thực lên Mặt Trăng)
        mesh.castShadow = true; 
    } else {
        // Sao Thủy, Sao Kim và các hành tinh khác không đổ bóng lên nhau
        mesh.castShadow = false; 
    }

    const group = new THREE.Group();
    group.add(mesh);
    scene.add(group);

    // Vị trí ban đầu không quan trọng vì sẽ được tính lại trong animate()
    // mesh.position.set(position, 0, 0); 

    // ----- Tạo Đường Quỹ Đạo Elip & Nghiêng ----------
    
    // Tỷ lệ khoảng cách: Sử dụng semiMajorAxis (AU) và nhân với tỷ lệ scale của mô hình (ví dụ: 60 units/AU)
    const scaleFactor = 60; // Thiết lập tỷ lệ của bạn (Earth là 1.0 AU, 60 units)
    const orbitRadius = semiMajorAxis * scaleFactor;
    
    // Tạo mảng điểm để vẽ đường elip nghiêng
    const curvePoints = [];
    const numPoints = 128;
    
    for (let i = 0; i <= numPoints; i++) {
        const theta = (i / numPoints) * Math.PI * 2; // Góc từ 0 đến 2*PI

        // 1. Tính toán Quỹ đạo Elip (Công thức quỹ đạo Elip trong mặt phẳng XY)
        // Vị trí r từ Mặt Trời theo theta: r = a(1 - e^2) / (1 + e*cos(theta))
        const p = orbitRadius * (1 - eccentricity * eccentricity);
        const r = p / (1 + eccentricity * Math.cos(theta)); 

        // Tọa độ (x, y) trên mặt phẳng quỹ đạo XZ tạm thời (giả sử x = r*cos(theta), z = r*sin(theta))
        const x = r * Math.cos(theta);
        const z = r * Math.sin(theta);
        
        // 2. Áp dụng Độ Nghiêng (Inclination)
        const vector = new THREE.Vector3(x, 0, z);

        // Xoay vector quanh trục X để áp dụng độ nghiêng (Chỉ cần xoay một lần cho đường quỹ đạo)
        const inclinationRadian = inclinationDeg * (Math.PI / 180);
        vector.applyAxisAngle(new THREE.Vector3(1, 0, 0), inclinationRadian); // Xoay quanh trục X
        
        curvePoints.push(vector);
    }
    
    // Tạo đường quỹ đạo từ các điểm
    const orbitGeometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const orbitMaterial = new THREE.LineBasicMaterial({ color: 0x555555 });
    const orbitLine = new THREE.Line(orbitGeometry, orbitMaterial);

    scene.add(orbitLine);

    // --- Tạo Nhãn HTML ---
    const label = document.createElement('div');
    label.className = 'planet-label';
    label.textContent = name.toUpperCase(); // Hiển thị tên (VD: EARTH)
    labelContainer.appendChild(label); // Thêm nhãn vào vùng chứa

    return { 
        mesh, group, orbitalSpeed, selfRotationSpeed, 
        semiMajorAxis, eccentricity, inclinationDeg,
        orbitLine,
        label,
        originalSize: size // Bổ sung tham chiếu đến nhãn
    };
    
}

function createMoon(size, texturePath, name, orbitalDistance, orbitalSpeed, parentGroup) {
    // 1. Geometry và Material của Mặt Trăng
    const moonGeometry = new THREE.SphereGeometry(size, 64, 64);
    const moonMaterial = new THREE.MeshPhongMaterial({
        map: textureLoader.load(texturePath)
    });
    const moonMesh = new THREE.Mesh(moonGeometry, moonMaterial);
    moonMesh.name = name;
    moonMesh.castShadow = true;

    // 2. Tạo Group cho Mặt Trăng
    const moonGroup = new THREE.Group(); 
    moonMesh.position.set(orbitalDistance, 0, 0); 
    moonGroup.add(moonMesh);

    // 3. Gắn group Mặt Trăng vào group Hành Tinh Mẹ (Trái Đất)
    parentGroup.add(moonGroup); 

    // --- ÁP DỤNG ĐỘ NGHIÊNG QUỸ ĐẠO ---
    const inclinationDeg = 5.14; 
    const inclinationRadian = inclinationDeg * (Math.PI / 180);
    
    // Xoay moonGroup quanh trục X của nó
    moonGroup.rotation.x = inclinationRadian;

    // --- TẠO ĐƯỜNG QUỸ ĐẠO MẶT TRĂNG ---
    const curvePoints = [];
    const numPoints = 64; // Dùng ít điểm hơn để tiết kiệm tài nguyên
    
    // Tạo các điểm trên quỹ đạo tròn (giả định Mặt Trăng quay tròn quanh Trái Đất)
    for (let i = 0; i <= numPoints; i++) {
        const theta = (i / numPoints) * Math.PI * 2;
        const x = orbitalDistance * Math.cos(theta);
        const z = orbitalDistance * Math.sin(theta);
        curvePoints.push(new THREE.Vector3(x, 0, z));
    }
    
    const orbitGeometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const orbitMaterial = new THREE.LineBasicMaterial({ color: 0x555555, linewidth: 1 });
    const orbitLine = new THREE.Line(orbitGeometry, orbitMaterial);

    // Thêm đường quỹ đạo vào group của Trái Đất để nó di chuyển theo Trái Đất
    moonGroup.add(orbitLine);
    
    // --- TẠO NHÃN HTML ---
    const label = document.createElement('div');
    label.className = 'planet-label'; // Tái sử dụng CSS của nhãn hành tinh
    label.textContent = name.toUpperCase(); 
    labelContainer.appendChild(label); 


    // Trả về đối tượng vệ tinh (Bổ sung orbitLine và label)
    return { 
        mesh: moonMesh, 
        group: moonGroup, 
        orbitalSpeed: orbitalSpeed,
        orbitLine: orbitLine, // Bổ sung đường quỹ đạo
        label: label,         // Bổ sung nhãn
        originalSize: size    // Giữ lại originalSize
    };
}


// Kích thước, texture, tên, tốc độ tự quay, bán trục lớn (AU), độ lệch tâm, độ nghiêng (Độ)

// Bán trục lớn: 0.39 AU. Độ lệch tâm: 0.206. Độ nghiêng: 7.00°
const mercury = createPlanet(1.5, './textures/mercury.jpg', 'Mercury', 0.010, 0.008, 0.39, 0.206, 7.00); 

// Bán trục lớn: 0.72 AU. Độ lệch tâm: 0.007. Độ nghiêng: 3.39°
const venus = createPlanet(2, './textures/venus.jpg', 'Venus', 0.007, 0.006, 0.72, 0.007, 3.39);

// Bán trục lớn: 1.00 AU. Độ lệch tâm: 0.017. Độ nghiêng: 0.00°
const earth = createPlanet(2, './textures/earth.jpg', 'Earth', 0.006, 0.005, 1.00, 0.017, 0.00);

// Bán trục lớn: 1.52 AU. Độ lệch tâm: 0.093. Độ nghiêng: 1.85°
const mars = createPlanet(1.5, './textures/mars.jpg', 'Mars', 0.005, 0.004, 1.52, 0.093, 1.85);

// Bán trục lớn: 5.20 AU. Độ lệch tâm: 0.048. Độ nghiêng: 1.30°
const jupiter = createPlanet(5, './textures/jupiter.jpg', 'Jupiter', 0.0025, 0.003, 5.20, 0.048, 1.30);

// Bán trục lớn: 9.54 AU. Độ lệch tâm: 0.054. Độ nghiêng: 2.48°
const saturn = createPlanet(4, './textures/saturn.jpg', 'Saturn', 0.0018, 0.0026, 9.54, 0.054, 2.48);

// Bán trục lớn: 19.20 AU. Độ lệch tâm: 0.047. Độ nghiêng: 0.77°
const uranus = createPlanet(3, './textures/uranus.jpg', 'Uranus', 0.0010, 0.0022, 19.20, 0.047, 0.77);

// Bán trục lớn: 30.06 AU. Độ lệch tâm: 0.009. Độ nghiêng: 1.77°
const neptune = createPlanet(3, './textures/neptune.jpg', 'Neptune', 0.0006, 0.0019, 30.06, 0.009, 1.77);

const moon = createMoon(
    0.5, // Kích thước
    './textures/moon.jpg',
    'Moon',
    4, // Khoảng cách từ Trái Đất
    0.08, // Tốc độ quay quanh Trái Đất
    earth.group // Group của Trái Đất là Group mẹ
);
const moonCoronaGeometry = new THREE.PlaneGeometry(6, 6);

function createGlowTexture(glowSharpness = 0.3) {
    const canvas = document.createElement('canvas');
    canvas.width = 128; // Tăng độ phân giải cho mượt
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 20, 64, 64, 64);
    
    // Màu trắng ở gần sát đĩa Mặt Trăng
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)'); 
    // glowSharpness càng thấp, ánh sáng càng tỏa ra xa và mờ dần
    gradient.addColorStop(glowSharpness, 'rgba(255, 255, 255, 0.5)'); 
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
}

const moonCoronaMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    map: createGlowTexture(),
    opacity: 0, // Mặc định ẩn
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false // Đảm bảo quầng sáng không che mất các thiên thể phía sau
});
const moonCorona = new THREE.Mesh(moonCoronaGeometry, moonCoronaMaterial);
moon.mesh.add(moonCorona);
const coronaCheckbox = document.getElementById('corona-toggle');

// Saturn ring
const ringGeometry = new THREE.RingGeometry(6, 9, 64); // Vòng trong 6, Vòng ngoài 9
const ringTex = textureLoader.load("./textures/saturn_ring.png")
const ringMaterial = new THREE.MeshBasicMaterial({
    map: ringTex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.5
});
ringGeometry.rotateX(Math.PI / 2); // Xoay 90 độ để nằm ngang
const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
saturn.mesh.add(ringMesh); // Thêm vành đai vào chính mesh của Saturn để nó tự quay theo hành tinh

// Lưu trữ tất cả hành tinh trong một mảng
const planets = [mercury, venus, earth, mars, jupiter, saturn, uranus, neptune];
const satellites = [moon];



const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let selectedPlanet = null; // Biến lưu hành tinh đang được theo dõi
const exitTrackingButton = document.getElementById('exit-tracking-button');

function onPlanetClick(event) {
    // console.log('CLICK EVENT FIRED.');
    
    // // 1. Kiểm tra xem click có phải trên bảng điều khiển UI không
    // if (event.target.closest('#controls')) {
    //     console.log('DEBUG: Click bị chặn vì nằm trên #controls.');
    //     return;
    // }
    
    // 2. Tính toán vị trí chuột chuẩn hóa (NDC: Normalized Device Coordinates)
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = - (event.clientY / window.innerHeight) * 2 + 1;
    
    // console.log(`DEBUG: Tọa độ NDC: X=${mouse.x.toFixed(2)}, Y=${mouse.y.toFixed(2)}`);

    // 3. Cập nhật Raycaster từ Camera và vị trí chuột
    raycaster.setFromCamera(mouse, camera);

    // 4. Chuẩn bị danh sách các đối tượng để kiểm tra
    // Ta chỉ cần lấy các mesh (lưới) của hành tinh
    const intersectObjects = planets.map(p => p.mesh);

    // 5. Kiểm tra va chạm: Dùng 'true' để kiểm tra đệ quy (quan trọng cho vành đai Saturn)
    const intersects = raycaster.intersectObjects(intersectObjects, true);

    if (intersects.length > 0) {
        // Lấy đối tượng đầu tiên va chạm
        let targetObject = intersects[0].object;
        
        // Logic để đảm bảo luôn chọn đối tượng cha (mesh hành tinh) nếu click vào vành đai (child mesh)
        while (targetObject.parent && targetObject.parent.name !== "" && !planets.some(p => p.mesh === targetObject)) {
            targetObject = targetObject.parent;
        }

        // Đảm bảo đối tượng cuối cùng là một hành tinh hợp lệ
        const foundPlanet = planets.find(p => p.mesh === targetObject);

        if (foundPlanet) {
            selectedPlanet = foundPlanet.mesh;

            controls.enabled = false;

            if (exitTrackingButton) {
                exitTrackingButton.style.display = 'block';
            }
            
            // THÔNG BÁO THÀNH CÔNG
            alert(`ĐÃ CHỌN: ${selectedPlanet.name}. Camera sẽ theo dõi.`);
            console.log(`THÀNH CÔNG: Đã chọn hành tinh: ${selectedPlanet.name}`);
        } else {
            console.log('DEBUG: Va chạm nhưng không phải mesh hành tinh chính.');
        }

    }
}

// ----------- HÀM XỬ LÝ DI CHUYỂN CHUỘT (HOVER) -----------
function onMouseMove(event) {
    if (event.target.closest('#controls')) {
        document.body.style.cursor = 'default';
        return;
    }

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = - (event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersectObjects = planets.map(p => p.mesh);
    const intersects = raycaster.intersectObjects(intersectObjects, true);

    if (intersects.length > 0) {
        document.body.style.cursor = 'pointer'; // Đổi con trỏ thành bàn tay
    } else {
        document.body.style.cursor = 'default'; // Trả về mặc định
    }
}

// ----------------- Thoát chế độ theo dõi ------------
function exitTrackingMode() {
    if (selectedPlanet) {
        selectedPlanet = null; // Bỏ chọn hành tinh
        controls.enabled = true; // Kích hoạt lại OrbitControls
        controls.target.set(0, 0, 0); // Đặt target về tâm Mặt Trời (vị trí ban đầu)
        controls.update(); // Cập nhật controls
        
        // Ẩn nút thoát
        if (exitTrackingButton) {
            exitTrackingButton.style.display = 'none';
        }
    }
}

// Đăng ký sự kiện
window.addEventListener('mousemove', onMouseMove, false);
window.addEventListener('click', onPlanetClick, false);
if (exitTrackingButton) {
    exitTrackingButton.addEventListener('click', exitTrackingMode);
}


// Biến lưu thời gian mô phỏng toàn cục
let time = Math.random() * 10000;
// Tỷ lệ Scale tương đương AU (đã dùng 60 units = 1 AU)
const scaleFactor = 60;
const tempVector = new THREE.Vector3(); // Dùng để tính toán lại vị trí 2D

// Biến kiểm soát cường độ phát sáng vòng nhật hoa
let targetBloomStrength = 0.0; // Mặc định tắt
// Giá trị Emissive cường độ cao dùng cho Corona, vượt xa ngưỡng Bloom (0.1)
const CORONA_EMISSIVE_INTENSITY = 5.0; 
// Biến lưu trạng thái Eclipse (Nhật / Nguyệt thực)
let eclipseType = null;


function animate() {
    requestAnimationFrame(animate);

    // Cập nhật thời gian mô phỏng (tăng dần theo tốc độ)
    // Nếu đang dừng vì nhật thực, không cập nhật thời gian
    if (!isPausedForEclipse) {
        time += speedFactor;
    }
    
    sun.rotation.y += 0.002 * speedFactor;

    // ============================================== I. XOAY HÀNH TINH ================================================
    planets.forEach(planet => {
        // Tự quay (Self-rotation)
        planet.mesh.rotation.y += planet.selfRotationSpeed * speedFactor;
        
        // ------------------------- 1. TÍNH TOÁN VỊ TRÍ ELIP & NGHIÊNG -------------------------------
        
        // 1. Tính Góc (Mean Anomaly - Góc Trung bình)
        const theta = time * planet.orbitalSpeed * 0.5;
        
        // 2. Tính bán kính r (Khoảng cách từ Mặt Trời)
        // Công thức Elip: r = a(1 - e^2) / (1 + e*cos(theta))
        const p = planet.semiMajorAxis * scaleFactor * (1 - planet.eccentricity * planet.eccentricity);
        const r = p / (1 + planet.eccentricity * Math.cos(theta)); 

        // 3. Tính tọa độ (X, Z) trên mặt phẳng quỹ đạo XZ tạm thời
        const x = r * Math.cos(theta);
        const z = r * Math.sin(theta);
        
        // 4. Áp dụng Độ Nghiêng (Rotation)
        const positionVector = new THREE.Vector3(x, 0, z);

        // Xoay vector quanh trục X để áp dụng độ nghiêng
        const inclinationRadian = planet.inclinationDeg * (Math.PI / 180);
        positionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), inclinationRadian);

        // 5. Cập nhật vị trí của GROUP (Không phải mesh)
        planet.group.position.copy(positionVector);


        // ---------------------- 2. PHÓNG TO ĐỘNG (Dynamic Scaling) -------------------------------

        // 1. Tính toán vị trí 3D thực tế của hành tinh
        planet.mesh.getWorldPosition(tempVector); 

        // 2. Tính toán khoảng cách từ Camera đến Hành Tinh
        const distance = camera.position.distanceTo(tempVector);

        // 3. Thiết lập ngưỡng và tính toán tỷ lệ tăng thêm
        // Ngưỡng tham chiếu: Khoảng cách mà hành tinh bắt đầu tăng kích thước (ví dụ: 100 units)
        const scaleReference = 100; 
        
        // Tỷ lệ tăng thêm: Tăng 0.005 lần kích thước gốc cho mỗi unit khoảng cách
        const scaleRate = 0.005; 
        
        // Tỷ lệ cuối cùng (1.0 là kích thước gốc)
        // Kích thước cuối cùng = 1.0 + (Khoảng cách * Tỷ lệ tăng)
        let finalScale = 1.0 + (distance * scaleRate); 
        
        // 4. Giới hạn tỷ lệ tăng tối đa (Ví dụ: tối đa tăng 5 lần kích thước gốc)
        const maxScaleFactor = 5.0; 
        finalScale = Math.min(finalScale, maxScaleFactor); 

        // 5. Áp dụng tỷ lệ mới lên mesh
        // Dùng scale.set để thay đổi kích thước của đối tượng mesh
        planet.mesh.scale.set(finalScale, finalScale, finalScale);
        
        // ----------------------- 3. ĐỒNG BỘ HÓA VỊ TRÍ NHÃN VÀ ẨN/HIỆN -------------------------------
        // 1. Tính toán vị trí 3D của hành tinh
        // planet.mesh.getWorldPosition(tempVector); (đã có)

        // 2. Tính toán khoảng cách từ Camera đến Hành Tinh
        // const distance = camera.position.distanceTo(tempVector); (đã có)

        // 3. TÍNH TOÁN NGƯỠNG HIỂN THỊ ĐỘNG (Dynamic Threshold)
        // Ngưỡng sẽ tăng theo khoảng cách của hành tinh đến Mặt Trời (semiMajorAxis)
        // Hành tinh càng xa, ngưỡng càng lớn, nhãn hiển thị càng sớm.
        // Công thức: Ngưỡng Cơ sở (100) + (semiMajorAxis * Tỷ lệ Tăng (50))
        const dynamicThreshold = 100 + (planet.semiMajorAxis * 50); 
        // Ví dụ: Earth (1.0 AU) -> Ngưỡng ~ 150
        // Ví dụ: Neptune (30.06 AU) -> Ngưỡng ~ 1600 (Sẽ hiển thị ngay cả khi camera rất xa)

        // 4. Chiếu vị trí 3D thành tọa độ pixel (Giữ nguyên)
        tempVector.project(camera); 
        const x2 = (tempVector.x * 0.5 + 0.5) * window.innerWidth;
        const y2 = (-tempVector.y * 0.5 + 0.5) * window.innerHeight;
        
        // 5. Cập nhật vị trí nhãn (Giữ nguyên)
        planet.label.style.left = `${x2}px`;
        planet.label.style.top = `${y2}px`;

        // 6. Logic Ẩn/Hiện Mới (Dùng Dynamic Threshold)
        if (distance < dynamicThreshold) {
            // Hiển thị và điều chỉnh độ trong suốt dựa trên khoảng cách
            // Mờ dần: Khi khoảng cách gần bằng ngưỡng, độ trong suốt giảm 50%
            const opacity = 1 - (distance / dynamicThreshold) * 0.5; 
            planet.label.style.opacity = opacity.toFixed(2);
        } else {
            // Ẩn nhãn nếu quá xa
            planet.label.style.opacity = '0';
        }
    });

    // ================================================ II. MẶT TRĂNG ===============================================
    satellites.forEach(satellite => {
        // Vệ tinh quay quanh Hành tinh Mẹ (dùng group)
        satellite.group.rotation.y += satellite.orbitalSpeed * speedFactor;

        // Tự quay (tùy chọn)
        satellite.mesh.rotation.y += 0.01 * speedFactor;
        
        // --- LOGIC DYNAMIC SCALING CHO VỆ TINH ---
        // (Để Mặt Trăng cũng được phóng to/thu nhỏ động)
        satellite.mesh.getWorldPosition(tempVector); 
        const distance = camera.position.distanceTo(tempVector);
        const scaleRate = 0.005;
        let finalScale = 1.0 + (distance * scaleRate); 
        const maxScaleFactor = 5.0; 
        finalScale = Math.min(finalScale, maxScaleFactor); 
        satellite.mesh.scale.set(finalScale, finalScale, finalScale);

        // --- LOGIC NHÃN MẶT TRĂNG (Giống Hành tinh) ---
        
        // 1. Tính toán vị trí 3D thực tế của Mặt Trăng
        // satellite.mesh.getWorldPosition(tempVector); (đã có)

        // 2. Tính toán khoảng cách từ Camera đến Mặt Trăng
        // const distance = camera.position.distanceTo(tempVector); (đã có)

        // 3. TÍNH TOÁN NGƯỠNG HIỂN THỊ ĐỘNG 
        // Dùng ngưỡng nhỏ hơn nhiều so với hành tinh vì nó ở gần
        const moonThreshold = 50; 

        // 4. Chiếu vị trí 3D thành tọa độ pixel
        tempVector.project(camera); 
        const x = (tempVector.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-tempVector.y * 0.5 + 0.5) * window.innerHeight;
        
        // 5. Cập nhật vị trí nhãn
        satellite.label.style.left = `${x}px`;
        satellite.label.style.top = `${y}px`;

        // 6. Logic Ẩn/Hiện Mới
        if (distance < moonThreshold) {
            // Mờ dần
            const opacity = 1 - (distance / moonThreshold) * 0.5; 
            satellite.label.style.opacity = opacity.toFixed(2);
        } else {
            // Ẩn nhãn nếu quá xa
            satellite.label.style.opacity = '0';
        }
    });

    // =============================== III. KIỂM TRA VÀ THÔNG BÁO NHẬT / NGUYỆT THỰC ================================

    // Lấy giá trị Emissive mặc định từ slider (Dựa trên logic ở cuối file: sunlight * 0.15)
    const sunlightSliderValue = parseFloat(sunlightSlider.value || 1.5);
    const defaultEmissiveIntensity = sunlightSliderValue * 0.15;
    let targetEmissiveIntensity = defaultEmissiveIntensity; // Mặc định là giá trị từ slider

    const currentSimTime = time; 

    // Chỉ kiểm tra nếu đã qua thời gian cooldown và không bị tạm dừng
    if (isEclipseDetectionActive && currentSimTime - lastEclipseTime > ECLIPSE_COOLDOWN) {

        // Lấy vị trí của các thiên thể
        const sunPosition = new THREE.Vector3(0, 0, 0); 
        const earthPosition = new THREE.Vector3();
        earth.group.getWorldPosition(earthPosition); // Vị trí Trái Đất
        const moonPosition = new THREE.Vector3();
        moon.mesh.getWorldPosition(moonPosition); // Vị trí Mặt Trăng

        // 1. TÍNH TOÁN ĐỘ THẲNG HÀNG GÓC (Angular Alignment)
        const sunToEarth = earthPosition.clone().sub(sunPosition); 
        const sunToMoon = moonPosition.clone().sub(sunPosition);
        
        const sunToEarthNormalized = sunToEarth.normalize();
        const sunToMoonNormalized = sunToMoon.normalize();
        
        const dotProduct = sunToEarthNormalized.dot(sunToMoonNormalized);
        const angleTolerance = 0.5;
        const angleThreshold = Math.cos(THREE.MathUtils.degToRad(angleTolerance)); 

        if (dotProduct > angleThreshold) {
            // Đã thỏa mãn điều kiện thẳng hàng góc

            // 2. TÍNH TOÁN THỨ TỰ THẲNG HÀNG
            const earthToMoon = moonPosition.clone().sub(earthPosition);
            const earthToMoonNormalized = earthToMoon.normalize();
            
            const orderDotProduct = sunToEarthNormalized.dot(earthToMoonNormalized);
            const eclipseThreshold = -0.99; 
            
            // let eclipseType = null;
            
            if (orderDotProduct < eclipseThreshold) {
                // Sun - Moon - Earth
                eclipseType = 'NHẬT THỰC (Sun - Moon - Earth)';
            } else if (orderDotProduct > eclipseThreshold * -1.0) {
                // Sun - Earth - Moon
                eclipseType = 'NGUYỆT THỰC (Sun - Earth - Moon)';
            }


            if (eclipseType) {
                // 3. Kiểm tra sự thẳng hàng Dọc (Vertical Alignment - Độ Nghiêng)
                const verticalOffset = Math.abs(moonPosition.y); 
                const eclipseZoneThreshold = earth.originalSize * 3.0; 

                if (verticalOffset < eclipseZoneThreshold) {
                    
                    // *** Xảy ra Hiện Tượng Che Khuất! ***

                    if (eclipseType.includes('NHẬT THỰC')) {
                        // Kích hoạt hiệu ứng Corona (Bloom) VÀ tăng độ sáng Mặt Trời
                        targetBloomStrength = 1.0; 
                        // targetEmissiveIntensity = CORONA_EMISSIVE_INTENSITY; 
                    }
                    
                    // 4. DỪNG VÀ THÔNG BÁO (Chỉ dừng nếu chưa bị tạm dừng)
                    if (!isPausedForEclipse) {
                        console.log(`*** ${eclipseType} XẢY RA! ***`);

                        lastSpeedFactor = speedFactor; 
                        speedFactor = 0;              
                        isPausedForEclipse = true;

                        // Cập nhật thanh trượt và nhãn hiển thị
                        if (speedSlider) {
                            speedSlider.value = 0;
                            speedValue.textContent = '0.0';
                        }
                        
                        const message = (eclipseType.includes('NGUYỆT THỰC'))
                            ? `NGUYỆT THỰC XẢY RA! Nhấn 'OK' để tiếp tục mô phỏng hoặc 'Cancel' để quan sát.`
                            : `NHẬT THỰC XẢY RA! Nhấn 'OK' để tiếp tục mô phỏng hoặc 'Cancel' để quan sát.`;

                        const shouldContinue = confirm(message);
                        
                        if (shouldContinue) {
                            speedFactor = lastSpeedFactor; 
                            isPausedForEclipse = false;
                            
                            // Cập nhật thanh trượt và nhãn hiển thị
                            if (speedSlider) {
                                speedSlider.value = lastSpeedFactor;
                                speedValue.textContent = lastSpeedFactor.toFixed(1);
                            }
                        }
                        
                        lastEclipseTime = currentSimTime; 
                    }
                }
            }
        }
    } else if (!isEclipseDetectionActive && isPausedForEclipse) {
        // Khôi phục tốc độ khi tắt checkbox trong lúc đang dừng
        speedFactor = lastSpeedFactor;
        isPausedForEclipse = false;
    }


    // --- KIỂM SOÁT HIỆU ỨNG CORONA SAU KHI DỪNG ---
    // Nếu không phải nhật thực HOẶC đã bấm OK (isPausedForEclipse = false) VÀ đã qua vị trí nhật thực
    // ta cần reset Emissive và Bloom về 0.
    if (!isPausedForEclipse) {
        targetBloomStrength = 0.0;
        targetEmissiveIntensity = defaultEmissiveIntensity;
    }

    // --- ĐIỀU KHIỂN QUẦNG SÁNG TRÊN MẶT TRĂNG ---
    let isCoronaEnabled = coronaCheckbox ? coronaCheckbox.checked : true;
    let targetMoonCoronaOpacity = 0;

    // Chỉ hiện Corona nếu đang trong trạng thái tạm dừng quan sát Nhật thực
    if (isPausedForEclipse && isCoronaEnabled) {
        if (eclipseType.includes('NHẬT THỰC')) { 
             // Độ sáng của quầng quanh Mặt Trăng
            const brightness = coronaBrightnessSlider ? parseFloat(coronaBrightnessSlider.value) : 0.3;
            targetMoonCoronaOpacity = brightness;
        }
    }

    // ==========================================  IV. THEO DÕI HÀNH TINH ========================================
    if (selectedPlanet) {
        const planetPosition = new THREE.Vector3();
        // Lấy vị trí thực tế của mesh trong không gian
        selectedPlanet.getWorldPosition(planetPosition);

        // Cập nhật target của OrbitControls đến vị trí hành tinh
        controls.target.lerp(planetPosition, 0.1); // Dùng lerp để chuyển target mượt mà hơn

        // Bật OrbitControls lại nếu nó đang bị tắt (sau lần click đầu tiên)
        if (!controls.enabled) {
            controls.enabled = true;
            // Cần thiết lập lại vị trí camera ban đầu khi vừa bật theo dõi
            const currentDistance = camera.position.distanceTo(controls.target);
            
            // Đặt camera lùi lại nếu quá gần hành tinh
            if (currentDistance < 20) {
                camera.position.set(planetPosition.x + 10, planetPosition.y + 10, planetPosition.z + 10);
            }
            
            controls.update();
        }
        
        // Luôn cập nhật OrbitControls để target di chuyển theo hành tinh
        controls.update(); 

    } else {
        // Khi ở chế độ tự do, luôn cập nhật OrbitControls (đảm bảo target vẫn là 0,0,0)
        controls.update(); 
    }


    // ======================================= V. ÁP DỤNG LERP CHO CÁC HIỆU ỨNG ========================================
    // Dùng LERP để cường độ Bloom thay đổi từ từ
    bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, targetBloomStrength, 0.05);

    // Cập nhật độ sáng phát xạ của Mặt Trời
    sunMaterial.emissiveIntensity = THREE.MathUtils.lerp(sunMaterial.emissiveIntensity, targetEmissiveIntensity, 0.05);
    sunMaterial.needsUpdate = true;

    // LERP độ trong suốt Corona
    moonCorona.material.opacity = THREE.MathUtils.lerp(
        moonCorona.material.opacity, 
        targetMoonCoronaOpacity, 
        0.05
    );
    moonCorona.lookAt(camera.position);

    // Cập nhật OrbitControls và render scene
    // renderer.render(scene, camera);
    composer.render(); // Dùng composer để render scene và áp dụng hiệu ứng Bloom
}

// -----------------------Thanh trượt----------------------------------------
let speedFactor = 0.5;

// Nhật thực
let lastEclipseTime = -Infinity; // Thời gian mô phỏng lần nhật thực cuối cùng
const ECLIPSE_COOLDOWN = 1000; // Ngưỡng thời gian mô phỏng (time unit) để tránh thông báo liên tục
// Biến điều khiển từ UI
const eclipseControl = document.getElementById('eclipse-control'); // Checkbox
let isEclipseDetectionActive = eclipseControl ? eclipseControl.checked : true; // Trạng thái ban đầu
let isPausedForEclipse = false; // Trạng thái dừng do nhật thực / nguyệt thực
// Xử lý sự kiện Checkbox điều khiển Nhật Thực
if (eclipseControl) {
    eclipseControl.addEventListener('change', (event) => {
        isEclipseDetectionActive = event.target.checked;
        
        // Nếu người dùng TẮT kiểm soát khi đang bị dừng, tiếp tục mô phỏng
        if (!isEclipseDetectionActive && isPausedForEclipse) {
            speedFactor = lastSpeedFactor; // Khôi phục tốc độ
            isPausedForEclipse = false;

            if (speedSlider) {
                speedSlider.value = lastSpeedFactor;
                speedValue.textContent = lastSpeedFactor.toFixed(1);
            }
        }
    });
}

// Lưu trữ tốc độ ban đầu trước khi dừng
let lastSpeedFactor = speedFactor;

// Lấy các phần tử UI
const speedSlider = document.getElementById('speedSlider');
const speedValue = document.getElementById('speedValue');

// Thiết lập Listener cho thanh trượt
if (speedSlider) {
    // Cập nhật giá trị speedFactor khi thanh trượt thay đổi
    speedSlider.addEventListener('input', (event) => {
        if (isPausedForEclipse) {
            isPausedForEclipse = false;
        }
        // Ép kiểu giá trị từ thanh trượt thành số thực (float)
        speedFactor = parseFloat(event.target.value);
        // Cập nhật giá trị hiển thị trên UI
        speedValue.textContent = speedFactor.toFixed(1); 
    });
}

const brightnessSlider = document.getElementById('brightnessSlider');
const brightnessValueSpan = document.getElementById('brightnessValue');

if (brightnessSlider && skyMaterial) {
    let brightnessFactor = parseFloat(brightnessSlider.value); 
    
    // Cập nhật giá trị màu ban đầu cho vật liệu
    skyMaterial.color.setScalar(brightnessFactor);

    brightnessSlider.addEventListener('input', (event) => {
        // Lấy giá trị mới từ thanh trượt
        brightnessFactor = parseFloat(event.target.value);
        
        // Điều chỉnh cường độ màu của vật liệu Skybox
        // setScalar(x) đặt tất cả các thành phần màu (R, G, B) bằng x
        skyMaterial.color.setScalar(brightnessFactor);
        
        // Cập nhật giá trị hiển thị trên UI
        brightnessValueSpan.textContent = brightnessFactor.toFixed(1); 
    });
}

const sunlightSlider = document.getElementById('sunlightSlider');
const sunlightValueSpan = document.getElementById('sunlightValue');

if (sunlightSlider && pointLight && sunMaterial) {
    // Lấy giá trị ban đầu và áp dụng
    const initialIntensity = parseFloat(sunlightSlider.value);
    pointLight.intensity = initialIntensity; 
    sunMaterial.emissiveIntensity = initialIntensity * 0.15; // Áp dụng cường độ phát sáng

    sunlightSlider.addEventListener('input', (event) => {
        const intensity = parseFloat(event.target.value);
        
        // 1. Điều chỉnh cường độ của PointLight (Ảnh hưởng đến hành tinh)
        pointLight.intensity = intensity;
        
        // 2. Điều chỉnh cường độ phát sáng của Mặt Trời (Ảnh hưởng đến vẻ ngoài)
        sunMaterial.emissiveIntensity = intensity * 0.15; 
        
        sunlightValueSpan.textContent = intensity.toFixed(1);
    });
}

const ambientSlider = document.getElementById('ambientSlider');
const ambientValueSpan = document.getElementById('ambientValue');

if (ambientSlider && ambientLight) {
    // Lấy giá trị ban đầu và áp dụng
    ambientLight.intensity = parseFloat(ambientSlider.value); 

    ambientSlider.addEventListener('input', (event) => {
        const intensity = parseFloat(event.target.value);
        // Điều chỉnh cường độ của AmbientLight (Ánh sáng phủ đều)
        ambientLight.intensity = intensity;
        ambientValueSpan.textContent = intensity.toFixed(2); // Hiển thị 2 chữ số thập phân
    });
}

// Bloom effect
const bloomToggle = document.getElementById('bloom-toggle');
if (bloomToggle) {
    bloomToggle.addEventListener('change', (event) => {
        bloomPass.enabled = event.target.checked;
    });
}

// Corona effect
const coronaSizeSlider = document.getElementById('coronaSizeSlider');
const coronaSizeValue = document.getElementById('coronaSizeValue');
const coronaGlowSlider = document.getElementById('coronaGlowSlider');
const coronaGlowValue = document.getElementById('coronaGlowValue');
const coronaBrightnessSlider = document.getElementById('coronaBrightnessSlider');
const coronaBrightnessValue = document.getElementById('coronaBrightnessValue');

if (coronaSizeSlider) {
    const initialSize = parseFloat(coronaSizeSlider.value);
    moonCorona.scale.set(initialSize/6, initialSize/6, 1);

    // Thay đổi kích thước (Range)
    coronaSizeSlider.addEventListener('input', (e) => {
        const size = parseFloat(e.target.value);
        moonCorona.scale.set(size/6, size/6, 1); // Điều chỉnh scale của Plane
        coronaSizeValue.textContent = size.toFixed(1);
    });
}

if (coronaGlowSlider) {
    const initialSharpness = parseFloat(coronaGlowSlider.value);
    moonCoronaMaterial.map.dispose(); // Giải phóng bộ nhớ texture cũ
    moonCoronaMaterial.map = createGlowTexture(initialSharpness);
    moonCoronaMaterial.needsUpdate = true;

    // Thay đổi độ tỏa (Sharpness)
    coronaGlowSlider.addEventListener('input', (e) => {
        const sharpness = parseFloat(e.target.value);
        // Tạo texture mới và thay thế texture cũ
        moonCoronaMaterial.map.dispose(); // Giải phóng bộ nhớ texture cũ
        moonCoronaMaterial.map = createGlowTexture(sharpness);
        moonCoronaMaterial.needsUpdate = true;
        coronaGlowValue.textContent = sharpness.toFixed(2);
    });
}

if (coronaBrightnessSlider) {
    coronaBrightnessSlider.addEventListener('input', (e) => {
        coronaBrightnessValue.textContent = parseFloat(e.target.value).toFixed(2);
    });
}

// --------------------------------------------------------------------------

// Sự kiện resize: Đảm bảo scene luôn hiển thị đúng khi cửa sổ trình duyệt thay đổi kích thước.
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});


animate();