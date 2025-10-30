document.addEventListener('DOMContentLoaded', async function() {

  // --- GLOBAL STATE & CONFIG ---
  let cars = [];
  const testimonials = [
    { name: "Stéphane K.", text: "Service irréprochable, chauffeur ponctuel et discret. Le véhicule était impeccable.", rating: 5 },
    { name: "Amina B.", text: "La voiture était parfaite pour mon mariage. L'équipe a été très professionnelle et à l'écoute.", rating: 5 },
    { name: "Kevin D.", text: "Réservation rapide et processus simple. Je recommande vivement pour les voyages d'affaires.", rating: 4 },
  ];

  // --- CART LOGIC ---
  const getCart = () => JSON.parse(localStorage.getItem('doualaDriveCart')) || [];
  const saveCart = (cart) => localStorage.setItem('doualaDriveCart', JSON.stringify(cart));

  const addToCart = (carId) => {
    let cart = getCart();
    if (!cart.includes(carId)) {
      cart.push(carId);
      saveCart(cart);
      updateCartCounter();
      // Optional: Add visual feedback
      const button = document.querySelector(`[data-car-id="${carId}"]`);
      if(button) {
        button.textContent = 'Ajouté !';
        button.disabled = true;
        setTimeout(() => {
          button.textContent = 'Ajouter au panier';
          button.disabled = false;
        }, 2000);
      }
    }
  };

  const removeFromCart = (carId) => {
    let cart = getCart();
    const numericCarId = parseInt(carId, 10);
    cart = cart.filter(id => id !== numericCarId);
    saveCart(cart);
    // Re-render the cart page to reflect the removal
    renderCartPage();
  };
  
  const clearCart = () => {
    saveCart([]);
    renderCartPage();
  };

  const updateCartCounter = () => {
    const counter = document.getElementById('cart-counter');
    if (counter) {
      counter.textContent = getCart().length;
    }
  };

  // --- UTILS ---
  function createImageWithFallback(src, alt, className) {
    const img = document.createElement('img');
    img.src = src; // The caller is now responsible for the correct path
    img.alt = alt;
    img.className = className + ' loading-placeholder';
    img.onload = () => img.classList.remove('loading-placeholder');
    img.onerror = () => {
      img.classList.remove('loading-placeholder');
      img.classList.add('image-error');
      img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAwIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDYwMCA0MDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI2MDAiIGhlaWdodD0iNDAwIiBmaWxsPSIjMzc0MTUxIi8+CjxwYXRoIGQ9Ik0yNTAgMTUwSDM1MFYyNTBIMjUwVjE1MFoiIGZpbGw9IiM5Q0EzQUYiLz4KPC9zdmc+';
    };
    return img;
  }

  function generateStars(rating) {
    let stars = '';
    for (let i = 0; i < 5; i++) { stars += i < rating ? '★' : '☆'; }
    return `<div class="text-amber-400">${stars}</div>`;
  }

  // --- RENDER FUNCTIONS ---
  function displayCars(carsToDisplay) {
    const container = document.getElementById('fleetPreview');
    if (!container) return;
    container.innerHTML = '';
    const cart = getCart();
    carsToDisplay.forEach((car, index) => {
      const carCard = document.createElement('div');
      carCard.className = 'car-card rounded-2xl overflow-hidden group flex flex-col';
      carCard.setAttribute('data-aos', 'fade-up');
      carCard.setAttribute('data-aos-delay', index * 100);
      const img = createImageWithFallback(car.image, car.name, 'w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500');
      
      carCard.innerHTML = `
        <div class="relative overflow-hidden">${img.outerHTML}<div class="absolute top-4 right-4 bg-amber-400 text-slate-900 px-3 py-1 rounded-full text-sm font-semibold">${car.category}</div></div>
        <div class="p-6 flex flex-col flex-grow">
          <h3 class="text-xl font-semibold mb-2">${car.name}</h3>
          <div class="text-amber-400 text-2xl font-bold mb-4">${car.price}</div>
          <p class="text-slate-400 text-sm mb-4">Disponible: ${car.quantity} unité(s)</p>
          ${car.tags && car.tags.length > 0 ? `<div class="flex flex-wrap gap-2 mb-4">${car.tags.map(tag => `<span class="text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded-full">${tag}</span>`).join('')}</div>` : ''}
          <div class="mt-auto flex gap-2">
            <button class="details-btn w-1/2 bg-slate-800/50 hover:bg-slate-700/70 text-white py-3 rounded-xl transition-colors font-semibold">Détails</button>
            <button class="add-to-cart-btn w-1/2 bg-slate-700 hover:bg-amber-400 hover:text-slate-900 text-white py-3 rounded-xl transition-colors font-semibold" data-car-id="${car.id}" ${cart.includes(car.id) ? 'disabled' : ''}>
              ${cart.includes(car.id) ? 'Ajouté' : 'Ajouter au panier'}
            </button>
          </div>
        </div>
      `;
      carCard.querySelector('.details-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          openCarModal(car);
      });
      carCard.querySelector('.add-to-cart-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          addToCart(car.id);
      });
      container.appendChild(carCard);
    });
  }

  function displayTestimonials() {
    const container = document.getElementById('testimonialsContainer');
    if (!container) return;
    container.innerHTML = '';
    testimonials.forEach((t, index) => {
      const card = document.createElement('div');
      card.className = 'testimonial-card p-6 rounded-2xl';
      card.setAttribute('data-aos', 'fade-up');
      card.setAttribute('data-aos-delay', index * 100);
      card.innerHTML = `${generateStars(t.rating)}<p class="text-slate-300 mt-4 mb-4">${t.text}</p><div class="text-sm text-slate-400 font-semibold">— ${t.name}</div>`;
      container.appendChild(card);
    });
  }

  // --- MODAL LOGIC ---
  const carModal = document.getElementById('carModal');
  if (carModal) {
    const closeModal = document.getElementById('closeModal');
    const modalImageContainer = document.getElementById('modal-image-container');
    const prevModalImage = document.getElementById('prev-modal-image');
    const nextModalImage = document.getElementById('next-modal-image');
    let currentModalImageIndex = 0;
    let currentCarImages = [];

    function showModalImage(index) {
      const total = currentCarImages.length;
      currentModalImageIndex = (index + total) % total;
      modalImageContainer.style.transform = `translateX(${-currentModalImageIndex * 100}%)`;
    }

    window.openCarModal = function(car) {
      document.getElementById('modal-car-name').textContent = car.name;
      document.getElementById('modal-car-category').textContent = car.category;
      document.getElementById('modal-car-price').textContent = car.price;
      document.getElementById('modal-car-features').innerHTML = car.features.map(f => `<li class="flex items-center gap-2 text-slate-300"><svg class="w-4 h-4 text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>${f}</li>`).join('');
      document.getElementById('modal-car-quantity').textContent = `Unités disponibles: ${car.quantity}`;
      document.getElementById('modal-booking-link').href = `pages/booking.html?model_id=${car.id}`;
      document.getElementById('modal-comments-link').href = `pages/comments.html?car_id=${car.id}`;

      modalImageContainer.innerHTML = '';
      currentCarImages = [car.image, ...car.details];
      currentCarImages.forEach(imgSrc => {
        const img = createImageWithFallback(imgSrc, car.name, 'w-full h-full object-cover modal-image-slide');
        modalImageContainer.appendChild(img);
      });
      
      showModalImage(0);
      carModal.classList.remove('hidden');
      carModal.classList.add('flex');
    }

    closeModal.addEventListener('click', () => carModal.classList.add('hidden'));
    carModal.addEventListener('click', (e) => { if (e.target === carModal) carModal.classList.add('hidden'); });
    nextModalImage.addEventListener('click', () => showModalImage(currentModalImageIndex + 1));
    prevModalImage.addEventListener('click', () => showModalImage(currentModalImageIndex - 1));
  }


  // --- PAGE-SPECIFIC LOGIC ---

  // Exposed function to render the cart page
  window.renderCartPage = async () => {
    const cartIds = getCart();
    const container = document.getElementById('cart-container');
    const emptyCartView = document.getElementById('cart-empty');
    const cartSummaryView = document.getElementById('cart-summary');

    if (!container || !emptyCartView || !cartSummaryView) return;

    if (cartIds.length === 0) {
      container.innerHTML = '';
      emptyCartView.classList.remove('hidden');
      cartSummaryView.classList.add('hidden');
      return;
    }

    emptyCartView.classList.add('hidden');
    cartSummaryView.classList.remove('hidden');
    container.innerHTML = `<div class="w-full h-32 loading-placeholder rounded-lg"></div>`; // Placeholder

    try {
      const response = await fetch('../api/cars-by-ids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: cartIds })
      });
      if (!response.ok) throw new Error('Failed to fetch cart items');
      
      const cartCars = await response.json();
      container.innerHTML = ''; // Clear placeholder

      cartCars.forEach(car => {
        const cartItem = document.createElement('div');
        cartItem.className = 'flex items-center bg-slate-900/50 p-4 rounded-lg gap-4';
        // CORRECTED PATH: Prepend '../' for cart page
        const img = createImageWithFallback(`../${car.image}`, car.name, 'w-32 h-24 object-cover rounded-md');
        
        cartItem.innerHTML = `
          <div class="flex-shrink-0">${img.outerHTML}</div>
          <div class="flex-grow">
            <h3 class="text-lg font-semibold">${car.name}</h3>
            <p class="text-amber-400 font-bold">${car.price}</p>
          </div>
          <div class="text-center">
            <a href="booking.html?model_id=${car.id}" class="bg-amber-400 text-slate-900 px-4 py-2 rounded-lg hover:bg-amber-300 transition-colors font-semibold">Réserver</a>
            <button class="remove-from-cart-btn text-xs text-slate-400 hover:text-red-400 transition-colors mt-2" data-car-id="${car.id}">Retirer</button>
          </div>
        `;
        container.appendChild(cartItem);
      });

      // Add event listeners for remove buttons
      document.querySelectorAll('.remove-from-cart-btn').forEach(button => {
        button.addEventListener('click', (e) => {
          const carId = e.target.getAttribute('data-car-id');
          removeFromCart(carId);
        });
      });
      
      // Add event listener for clear cart button
      document.getElementById('clear-cart-btn').addEventListener('click', clearCart);

    } catch (error) {
      console.error("Error rendering cart:", error);
      container.innerHTML = `<p class="text-red-400">Erreur lors du chargement du panier.</p>`;
    }
  };


  // --- INITIALIZATION ---
  async function initializeApp() {
    updateCartCounter();

    // Logic for the main page (fleet, filters, etc.)
    if (document.getElementById('fleetPreview')) {
      await initializeCars();
      initializeFilters();
      displayTestimonials();
    }
    
    // Other general initializations
    initializeCarousels();
    initializeMobileMenu();
    initializeSmoothScroll();
    initializePWA();
  }

  async function initializeCars(filterTag = '') {
    try {
      const url = filterTag ? `/api/cars?tag=${filterTag}` : '/api/cars';
      const response = await fetch(url);
      if (!response.ok) throw new Error('Network response was not ok');
      cars = await response.json();
      displayCars(cars);
    } catch (error) {
      console.error('Failed to fetch cars:', error);
      const fleetPreview = document.getElementById('fleetPreview');
      if(fleetPreview) fleetPreview.innerHTML = `<p class="text-red-400 col-span-full">Erreur de chargement des véhicules. Assurez-vous que le serveur backend est bien démarré.</p>`;
    }
  }

  async function initializeFilters() {
    const filterContainer = document.getElementById('car-filters');
    if (!filterContainer) return;

    try {
      const response = await fetch('/api/tags');
      if (!response.ok) throw new Error('Failed to fetch tags');
      const tags = await response.json();

      tags.forEach(tag => {
        const button = document.createElement('button');
        button.className = 'filter-btn px-5 py-2 rounded-full bg-slate-800 hover:bg-amber-400 hover:text-slate-900 transition-colors text-sm font-semibold';
        button.textContent = tag;
        button.setAttribute('data-tag', tag);
        filterContainer.appendChild(button);
      });

      // Add event listeners to filter buttons
      filterContainer.addEventListener('click', async (e) => {
        if (e.target.classList.contains('filter-btn')) {
          const currentActive = filterContainer.querySelector('.filter-btn.bg-amber-400');
          if (currentActive) {
            currentActive.classList.remove('bg-amber-400', 'text-slate-900');
            currentActive.classList.add('bg-slate-800', 'text-slate-100');
          }
          e.target.classList.remove('bg-slate-800', 'text-slate-100');
          e.target.classList.add('bg-amber-400', 'text-slate-900');
          await initializeCars(e.target.getAttribute('data-tag'));
        }
      });
      const allButton = filterContainer.querySelector('[data-tag=""]');
      if (allButton) {
        allButton.classList.remove('bg-slate-800', 'text-slate-100');
        allButton.classList.add('bg-amber-400', 'text-slate-900');
      }

    } catch (error) {
      console.error('Failed to initialize filters:', error);
    }
  }
  
  function initializeCarousels() {
    const videoContainer = document.getElementById('video-container');
    if (videoContainer) {
      let currentVideoIndex = 0;
      const prevVideo = document.getElementById('prev-video');
      const nextVideo = document.getElementById('next-video');
      function showVideo(index) {
          const total = videoContainer.children.length;
          currentVideoIndex = (index + total) % total;
          videoContainer.style.transform = `translateX(${-currentVideoIndex * 100}%)`;
      }
      nextVideo.addEventListener('click', () => showVideo(currentVideoIndex + 1));
      prevVideo.addEventListener('click', () => showVideo(currentVideoIndex - 1));
    }
  }
  
  function initializeMobileMenu() {
    const menuToggle = document.getElementById('menuToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    if (menuToggle) {
      menuToggle.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    }
  }
  
  function initializeSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        e.preventDefault();
        document.querySelector(this.getAttribute('href')).scrollIntoView({ behavior: 'smooth' });
      });
    });
  }
  
  function initializePWA() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
    }
  }

  // Run initialization
  initializeApp();
});