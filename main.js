const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

// Renderer
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Vị trí camera ban đầu
camera.position.set(0, 400, 500);

// Thêm điều khiển camera (OrbitControls)
const controls = new THREE.OrbitControls(camera, renderer.domElement);

// Điểm sáng (PointLight) đặt ở vị trí Mặt Trời
const pointLight = new THREE.PointLight(0xFFFFFF, 2, 500); // Màu trắng, cường độ 2, phạm vi 500
scene.add(pointLight);
// pointLight.position.set(0, 0, 0);
// PointLight mặc định ở vị trí (0, 0, 0)

const ambientLight = new THREE.AmbientLight(0xFFFFFF, 0.33);
scene.add(ambientLight);

// Texture Loader để tải hình ảnh bề mặt
const textureLoader = new THREE.TextureLoader();

// -----------Thêm background------------------------------------------------
const backgroundTexture = textureLoader.load('./textures/milky_way.jpg');

// Tạo Geometry (Hình cầu rất lớn)
// Bán kính lớn (500) để đảm bảo bao quanh tất cả các hành tinh.
const skyGeometry = new THREE.SphereGeometry(500, 60, 40); 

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

// -----------------------Thanh trượt----------------------------------------
let speedFactor = 0.5;

// Lấy các phần tử UI
const speedSlider = document.getElementById('speedSlider');
const speedValueSpan = document.getElementById('speedValue');
const brightnessSlider = document.getElementById('brightnessSlider');
const brightnessValueSpan = document.getElementById('brightnessValue');
const sunlightSlider = document.getElementById('sunlightSlider');
const sunlightValueSpan = document.getElementById('sunlightValue');
const ambientSlider = document.getElementById('ambientSlider');
const ambientValueSpan = document.getElementById('ambientValue');

// Thiết lập Listener cho thanh trượt
if (speedSlider) {
    // Cập nhật giá trị speedFactor khi thanh trượt thay đổi
    speedSlider.addEventListener('input', (event) => {
        // Ép kiểu giá trị từ thanh trượt thành số thực (float)
        speedFactor = parseFloat(event.target.value);
        // Cập nhật giá trị hiển thị trên UI
        speedValueSpan.textContent = speedFactor.toFixed(1); 
    });
}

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

if (sunlightSlider && pointLight) {
    // Lấy giá trị ban đầu và áp dụng
    pointLight.intensity = parseFloat(sunlightSlider.value); 

    sunlightSlider.addEventListener('input', (event) => {
        const intensity = parseFloat(event.target.value);
        // Điều chỉnh cường độ của PointLight (Nguồn sáng Mặt Trời)
        pointLight.intensity = intensity;
        sunlightValueSpan.textContent = intensity.toFixed(1);
    });
}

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
// --------------------------------------------------------------------------

function createPlanet(size, texturePath, position, orbitalSpeed, selfRotationSpeed) {
    const geometry = new THREE.SphereGeometry(size, 32, 32);
    const material = new THREE.MeshPhongMaterial({
        map: textureLoader.load(texturePath)
    });
    const mesh = new THREE.Mesh(geometry, material);

    // Group cho phép hành tinh và quỹ đạo của nó quay quanh Mặt Trời
    const group = new THREE.Group();
    group.add(mesh);
    scene.add(group);

    mesh.position.set(position, 0, 0); // Đặt vị trí ban đầu trên trục X

    // Đường Quỹ Đạo
    const orbitRadius = position;
    
    // 1. Geometry: Sử dụng RingGeometry để tạo một vòng mỏng
    const orbitGeometry = new THREE.RingGeometry(orbitRadius - 0.1, orbitRadius + 0.1, 100); 
    
    // 2. Material: LineBasicMaterial cho đường nét liền màu xám nhạt
    const orbitMaterial = new THREE.MeshBasicMaterial({
        color: 0x555555, // Màu xám nhạt
        side: THREE.DoubleSide // Vẽ cả hai mặt
    });

    const orbitMesh = new THREE.Mesh(orbitGeometry, orbitMaterial);
    
    // 3. Xoay để nằm ngang (trên mặt phẳng XZ)
    orbitMesh.rotation.x = Math.PI / 2; // Xoay 90 độ

    scene.add(orbitMesh);

    return { mesh, group, orbitalSpeed, selfRotationSpeed };
}

const sunGeometry = new THREE.SphereGeometry(10, 32, 32);
const sunMaterial = new THREE.MeshBasicMaterial({
    map: textureLoader.load('./textures/sun.jpg')
});
const sun = new THREE.Mesh(sunGeometry, sunMaterial);
scene.add(sun);
// Mặt Trời không cần Group vì nó là trung tâm.

// Kích thước, texture, khoảng cách từ Mặt Trời, tốc độ quay quanh
const mercury = createPlanet(1.5, './textures/mercury.jpg', 23.4, 0.008, 0.015);
const venus = createPlanet(2, './textures/venus.jpg', 43.2, 0.006, 0.005);
const earth = createPlanet(2, './textures/earth.jpg', 60, 0.005, 0.01);
const mars = createPlanet(1.5, './textures/mars.jpg', 91.2, 0.004, 0.009);
const jupiter = createPlanet(5, './textures/jupiter.jpg', 150, 0.003, 0.05);
const saturn = createPlanet(4, './textures/saturn.jpg', 220, 0.0026, 0.045);
const uranus = createPlanet(3, './textures/uranus.jpg', 300, 0.0022, 0.03);
const neptune = createPlanet(3, './textures/neptune.jpg', 400, 0.0019, 0.035);

// Saturn ring
const ringGeometry = new THREE.RingGeometry(6, 9, 64); // Vòng trong 6, Vòng ngoài 9
const ringTex = textureLoader.load("./textures/saturn_ring.png")
const ringMaterial = new THREE.MeshBasicMaterial({
    // Bạn cần cung cấp texture saturn_ring.png (nên có độ trong suốt)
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

function animate() {
    requestAnimationFrame(animate);

    // Nếu speedFactor là 0.0, mọi chuyển động sẽ dừng lại.
    
    sun.rotation.y += 0.002 * speedFactor;

    planets.forEach(planet => {
        // Tự quay (Self-rotation)
        planet.mesh.rotation.y += planet.selfRotationSpeed * speedFactor;
        // Quay Quanh Mặt Trời (Orbital rotation)
        planet.group.rotation.y += planet.orbitalSpeed * speedFactor;
    });

    // Cập nhật OrbitControls và render scene
    controls.update();
    renderer.render(scene, camera);
}

// Sự kiện resize: Đảm bảo scene luôn hiển thị đúng khi cửa sổ trình duyệt thay đổi kích thước.
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});





animate();