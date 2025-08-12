/**
 * STEP 1 — INTRO Controller for Lion & Elephant Webflow Project
 * 
 * Orchestrates the intro sequence with:
 * - Preloading intro frames
 * - Sequential video playback on canvas
 * - Menu/logo animation at center
 * - Line-1 text reveal (orange → white)
 * - Transition to Hero preparation
 */

// ===== CONFIG =====
const INTRO_CONFIG = {
  frames: {
    baseURL: "./framesIntro/avid/",  // Modifiable facilement
    prefix: "introFrame",
    start: 1,
    end: 401,                        // 401 frames disponibles
    ext: "avif"
  },
  video: {
    fps: 24,                         // Lecture auto, raisonnable
    loop: false
  },
  revealLine1: {
    colorFrom: "#FF9D29",
    colorTo: "#FFFFFF",
    // Calcul interne : appear = fast (≈45%) + hold orange (≈60–80ms) + color (≈55%)
    // Stagger dynamique pour que la dernière lettre finisse exactement à la fin
  }
};

// ===== INTRO CONTROLLER CLASS =====
class IntroController {
  constructor() {
    this.preloadedImages = [];
    this.currentFrame = 0;
    this.canvas = null;
    this.ctx = null;
    this.videoAnimationId = null;
    this.isPlaying = false;
    this.splitTextInstance = null;
    this.transitionPromise = null;
    
    // Éléments DOM (vérifiés à l'init)
    this.preloaderSection = null;
    this.introSection = null;
    this.introCanvas = null;
    this.line1Element = null;
  }

  /**
   * Point d'entrée principal - Monte l'intro complète
   */
  async init() {
    console.log('[Intro] mount');
    
    // Vérification des éléments DOM requis
    if (!this.checkDOMElements()) {
      console.warn('[Intro] Missing required DOM elements, skipping intro');
      return this.resolveImmediately();
    }

    // Support accessibility
    if (this.shouldSkipAnimations()) {
      console.log('[Intro] Reduced motion detected, skipping animations');
      return this.resolveImmediately();
    }

    try {
      // Préchargement des frames
      await this.preload();
      
      // Configuration des états initiaux
      this.mount();
      
      // Démarrage de l'orchestration
      this.startIntroSequence();
      
    } catch (error) {
      console.error('[Intro] Error during initialization:', error);
      return this.resolveImmediately();
    }
  }

  /**
   * Vérifie la présence des éléments DOM requis
   */
  checkDOMElements() {
    this.preloaderSection = document.querySelector('#preloaderSection');
    this.introSection = document.querySelector('#introSection');
    this.introCanvas = document.querySelector('#introCanvas');
    this.line1Element = document.querySelector('.intro-text.line-1');

    if (!this.preloaderSection) {
      console.warn('[Intro] #preloaderSection not found');
      return false;
    }
    if (!this.introSection) {
      console.warn('[Intro] #introSection not found');
      return false;
    }
    if (!this.introCanvas) {
      console.warn('[Intro] #introCanvas not found');
      return false;
    }
    if (!this.line1Element) {
      console.warn('[Intro] .intro-text.line-1 not found');
      return false;
    }

    return true;
  }

  /**
   * Vérifie si les animations doivent être désactivées (accessibility)
   */
  shouldSkipAnimations() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Résolution immédiate pour les cas d'erreur ou accessibility
   */
  resolveImmediately() {
    // État statique : overlay off, line-1 visible
    if (this.preloaderSection) {
      gsap.set(this.preloaderSection, { autoAlpha: 0 });
    }
    if (this.line1Element) {
      gsap.set(this.line1Element, { autoAlpha: 1, color: INTRO_CONFIG.revealLine1.colorTo });
    }
    
    console.log('[Intro] done (immediate)');
    return Promise.resolve();
  }

  /**
   * Précharge toutes les frames d'intro
   */
  async preload() {
    return new Promise((resolve, reject) => {
      const { frames } = INTRO_CONFIG;
      const totalFrames = frames.end - frames.start + 1;
      let loadedCount = 0;
      let hasError = false;

      console.log(`[Intro] Starting preload of ${totalFrames} frames`);

      for (let i = frames.start; i <= frames.end; i++) {
        const img = new Image();
        const frameNumber = String(i).padStart(3, '0');
        const src = `${frames.baseURL}${frames.prefix}-${frameNumber}.${frames.ext}`;

        img.onload = () => {
          loadedCount++;
          const progress = Math.round((loadedCount / totalFrames) * 100);
          console.log(`[Intro] preload ${progress}%`);
          
          if (loadedCount === totalFrames) {
            console.log('[Intro] preload complete');
            resolve();
          }
        };

        img.onerror = () => {
          if (!hasError) {
            hasError = true;
            console.error(`[Intro] Failed to load frame: ${src}`);
            reject(new Error(`Failed to load frame: ${src}`));
          }
        };

        img.src = src;
        this.preloadedImages[i - 1] = img; // Index 0-based
      }
    });
  }

  /**
   * Configure les états initiaux après preload
   */
  mount() {
    // Canvas setup
    this.canvas = this.introCanvas;
    this.ctx = this.canvas.getContext('2d');
    
    // Responsive canvas sizing
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    // États initiaux
    gsap.set(this.preloaderSection, { autoAlpha: 1 });
    gsap.set(this.introSection, { autoAlpha: 1 });
    
    // Line-1 initial state (préparer SplitText)
    this.prepareLine1();
    
    // Dessiner le premier frame
    if (this.preloadedImages[0]) {
      this.drawFrame(0);
    }

    console.log('[Intro] mount complete');
  }

  /**
   * Redimensionne le canvas de manière responsive
   */
  resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio;
    this.canvas.height = rect.height * window.devicePixelRatio;
    this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }

  /**
   * Prépare le texte line-1 avec SplitText
   */
  prepareLine1() {
    // Vérifier si SplitText est disponible
    if (typeof SplitText === 'undefined') {
      console.warn('[Intro] SplitText not available, using fallback');
      gsap.set(this.line1Element, { 
        autoAlpha: 0, 
        color: INTRO_CONFIG.revealLine1.colorFrom 
      });
      return;
    }

    // Créer ou réutiliser SplitText
    if (this.splitTextInstance) {
      this.splitTextInstance.revert();
    }

    this.splitTextInstance = new SplitText(this.line1Element, {
      type: "lines,words,chars"
    });

    // Forcer overflow visible sur les wrappers
    gsap.set([this.splitTextInstance.lines, this.splitTextInstance.words], {
      overflow: "visible"
    });

    // État initial des caractères
    gsap.set(this.splitTextInstance.chars, {
      opacity: 0,
      color: INTRO_CONFIG.revealLine1.colorFrom
    });
  }

  /**
   * Démarre la séquence d'intro orchestrée
   */
  startIntroSequence() {
    console.log('[Intro] Starting intro sequence');
    
    // Timeline principale d'orchestration
    const masterTL = gsap.timeline();

    // T0: Démarrer le menu et la vidéo en parallèle
    masterTL.add(() => {
      this.animateMenu();
      this.playIntroVideo();
    }, 0);

    // Pendant l'animation du menu: révéler line-1
    masterTL.add(() => {
      this.revealLine1();
    }, 1); // 1 seconde après le début

    // Transition vers Hero (avant la fin de la vidéo)
    const transitionTime = (INTRO_CONFIG.frames.end / INTRO_CONFIG.video.fps) - 2; // 2s avant la fin
    masterTL.add(() => {
      this.transitionToHero();
    }, transitionTime);
  }

  /**
   * Joue la vidéo d'intro (séquence d'images sur canvas)
   */
  playIntroVideo() {
    console.log('[Intro] video start');
    
    this.isPlaying = true;
    this.currentFrame = 0;
    
    const fps = INTRO_CONFIG.video.fps;
    const frameDuration = 1000 / fps; // ms per frame
    let lastTime = 0;

    const animate = (currentTime) => {
      if (!this.isPlaying) return;

      if (currentTime - lastTime >= frameDuration) {
        this.drawFrame(this.currentFrame);
        this.currentFrame++;
        
        if (this.currentFrame >= this.preloadedImages.length) {
          if (INTRO_CONFIG.video.loop) {
            this.currentFrame = 0;
          } else {
            this.isPlaying = false;
            console.log('[Intro] video end');
            return;
          }
        }
        
        lastTime = currentTime;
      }

      this.videoAnimationId = requestAnimationFrame(animate);
    };

    this.videoAnimationId = requestAnimationFrame(animate);
  }

  /**
   * Dessine une frame sur le canvas
   */
  drawFrame(frameIndex) {
    if (!this.ctx || !this.preloadedImages[frameIndex]) return;

    const img = this.preloadedImages[frameIndex];
    const canvas = this.canvas;
    
    // Clear canvas
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Calculate scaling to cover the canvas while maintaining aspect ratio
    const canvasAspect = canvas.width / canvas.height;
    const imgAspect = img.width / img.height;
    
    let drawWidth, drawHeight, offsetX, offsetY;
    
    if (canvasAspect > imgAspect) {
      // Canvas is wider than image
      drawWidth = canvas.width;
      drawHeight = canvas.width / imgAspect;
      offsetX = 0;
      offsetY = (canvas.height - drawHeight) / 2;
    } else {
      // Canvas is taller than image
      drawWidth = canvas.height * imgAspect;
      drawHeight = canvas.height;
      offsetX = (canvas.width - drawWidth) / 2;
      offsetY = 0;
    }
    
    this.ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
  }

  /**
   * Animation du menu/logo au centre (placeholder structure claire)
   */
  animateMenu() {
    console.log('[Intro] menu start');
    
    // Timeline pour l'animation du menu/logo
    const menuTL = gsap.timeline({
      onComplete: () => {
        console.log('[Intro] menu end');
      }
    });

    // PLACEHOLDER: Structure claire pour l'animation du menu
    // À personnaliser selon les éléments réels du menu dans Webflow
    
    // Exemple de structure:
    // 1. Éléments du menu apparaissent progressivement au centre
    // 2. Logo se construit/dessine
    // 3. Menu se stabilise au centre
    
    menuTL
      .from('.menu-element', {
        duration: 0.8,
        opacity: 0,
        scale: 0.8,
        stagger: 0.1,
        ease: "back.out(1.7)"
      })
      .from('.logo-element', {
        duration: 1.2,
        drawSVG: "0%",
        ease: "power2.inOut"
      }, "-=0.4")
      .to('.menu-container', {
        duration: 0.5,
        scale: 1,
        ease: "power2.out"
      });

    // Note: Les sélecteurs ci-dessus sont des placeholders
    // À remplacer par les vrais sélecteurs du menu Webflow
  }

  /**
   * Révélation de la ligne 1 avec animation lettre par lettre
   */
  revealLine1() {
    console.log('[Intro] line-1 appear start');
    
    if (!this.splitTextInstance || !this.splitTextInstance.chars) {
      // Fallback sans SplitText
      gsap.to(this.line1Element, {
        duration: 1.5,
        autoAlpha: 1,
        color: INTRO_CONFIG.revealLine1.colorTo,
        ease: "power2.out",
        onComplete: () => {
          console.log('[Intro] line-1 fully visible');
        }
      });
      return;
    }

    const chars = this.splitTextInstance.chars;
    const totalChars = chars.length;
    
    // Calcul du stagger dynamique
    const totalDuration = 2; // Durée totale souhaitée
    const appearDuration = totalDuration * 0.45; // 45% pour l'apparition
    const holdDuration = 0.07; // 70ms de hold orange
    const colorDuration = totalDuration * 0.55; // 55% pour la transition couleur
    
    const staggerEach = appearDuration / totalChars;
    
    // Timeline pour chaque caractère
    chars.forEach((char, index) => {
      const tl = gsap.timeline({
        delay: index * staggerEach
      });
      
      // Apparition (opacity 0→1)
      tl.to(char, {
        duration: 0.3,
        opacity: 1,
        ease: "power4.out",
        immediateRender: false
      });
      
      // Hold orange
      tl.to({}, { duration: holdDuration });
      
      // Transition couleur orange → blanc
      tl.to(char, {
        duration: colorDuration,
        color: INTRO_CONFIG.revealLine1.colorTo,
        ease: "power1.out"
      });
      
      // Callback sur le dernier caractère
      if (index === totalChars - 1) {
        tl.call(() => {
          console.log('[Intro] line-1 fully visible');
        });
      }
    });
  }

  /**
   * Transition vers Hero: fade to black + menu up + overlay out
   */
  transitionToHero() {
    console.log('[Intro] transition start (fade to black + menu up + overlay out)');
    
    return new Promise((resolve) => {
      this.transitionPromise = resolve;
      
      const transitionTL = gsap.timeline({
        onComplete: () => {
          console.log('[Intro] done (ready for Hero)');
          resolve();
        }
      });

      // Arrêter la vidéo
      this.isPlaying = false;
      if (this.videoAnimationId) {
        cancelAnimationFrame(this.videoAnimationId);
      }

      // Fade to black du canvas
      transitionTL.to(this.introCanvas, {
        duration: 1,
        autoAlpha: 0,
        ease: "power2.inOut"
      });

      // Menu/logo remonte (center → top) et overlay disparaît
      transitionTL.to('.menu-container', {
        duration: 1.2,
        yPercent: -100,
        ease: "power2.inOut"
      }, "-=0.5")
      .to(this.preloaderSection, {
        duration: 0.8,
        autoAlpha: 0,
        pointerEvents: "none", // Désactive les interactions
        ease: "power2.inOut"
      }, "-=0.8");

      // Note: line-1 reste visible (ne pas la cacher ici)
    });
  }

  /**
   * Nettoyage des ressources
   */
  destroy() {
    // Arrêter l'animation vidéo
    this.isPlaying = false;
    if (this.videoAnimationId) {
      cancelAnimationFrame(this.videoAnimationId);
    }

    // Nettoyer SplitText
    if (this.splitTextInstance) {
      this.splitTextInstance.revert();
    }

    // Nettoyer les event listeners
    window.removeEventListener('resize', this.resizeCanvas);
    
    // Vider les images préchargées
    this.preloadedImages = [];
  }
}

// ===== WEBFLOW NAMESPACE INTEGRATION =====
window.Webflow = window.Webflow || [];
window.Webflow.push(() => {
  console.log('[Intro] Webflow ready, initializing intro controller');
  
  // Créer et initialiser le contrôleur d'intro
  const introController = new IntroController();
  
  // Exposer le contrôleur globalement pour les steps suivants
  window.IntroController = introController;
  
  // Démarrer l'intro
  introController.init().then(() => {
    // L'intro est terminée, le Hero peut être activé dans un step ultérieur
    console.log('[Intro] Controller ready for Hero step');
  }).catch((error) => {
    console.error('[Intro] Failed to initialize:', error);
  });
});

// ===== CUSTOM EASE DEFINITION (optionnel) =====
// Si besoin d'un ease "mécanique" spécifique
if (typeof gsap !== 'undefined' && gsap.registerPlugin) {
  try {
    gsap.registerPlugin(CustomEase);
    CustomEase.create("mechIn", "M0,0 C0.25,0.46 0.45,0.94 1,1");
  } catch (e) {
    // CustomEase pas disponible, utiliser power4.out
    console.log('[Intro] CustomEase not available, using power4.out');
  }
}
