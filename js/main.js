/* ==========================================================================
   Venture Studio Capital Partners (VSC Partners)
   Main Motion Choreography & Interactive Controls
   ========================================================================== */

(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Pure Utility & Validation Logic (Decoupled for Unit Testing)
     ------------------------------------------------------------------------ */
  const LOAN_PRODUCTS = [
    'Business Loan',
    'Collateral-Free Loan',
    'Working Capital Loan',
    'Project Loan',
    'Equity Funding',
    'Loan Takeover',
  ];

  function normalizePhone(raw) {
    if (typeof raw !== 'string') return '';
    let digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits;
  }

  function parseAmount(raw) {
    if (typeof raw !== 'string' && typeof raw !== 'number') return NaN;
    const cleaned = String(raw).replace(/[₹,\s]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 ? num : NaN;
  }

  function validateCallbackForm(fields) {
    const errors = {};
    const name = typeof fields.name === 'string' ? fields.name.trim() : '';
    const phoneDigits = normalizePhone(fields.phone || '');
    const loanType = typeof fields.loanType === 'string' ? fields.loanType.trim() : '';
    const amountNum = parseAmount(fields.amount || '');

    if (name.length < 2) {
      errors.name = 'Please enter your full name (at least 2 characters).';
    }
    if (!/^\d{10}$/.test(phoneDigits)) {
      errors.phone = 'Please enter a valid 10-digit phone number.';
    }
    if (!LOAN_PRODUCTS.includes(loanType)) {
      errors.loanType = 'Please select a loan solution.';
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      errors.amount = 'Please enter a valid loan amount in rupees.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      normalized: {
        name,
        phone: phoneDigits,
        loanType,
        amount: amountNum,
      },
    };
  }

  function computeFanCardStyle(index, total) {
    const count = Math.max(1, total);
    const mid = (count - 1) / 2;
    const progress = count === 1 ? 0 : (index - mid) / mid; // -1 to +1
    return {
      rotation: Number((progress * 24).toFixed(2)), // exact -24deg to +24deg
      xSpread: Math.round(progress * 130),
      yArc: Math.round(Math.abs(progress) * Math.abs(progress) * 34),
      zIndex: count - Math.round(Math.abs(index - mid)),
    };
  }

  const VSCUtils = {
    LOAN_PRODUCTS,
    normalizePhone,
    parseAmount,
    validateCallbackForm,
    computeFanCardStyle,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = VSCUtils;
    return;
  }
  global.VSCUtils = VSCUtils;

  /* ------------------------------------------------------------------------
     2. DOM Initialization & Motion Choreography
     ------------------------------------------------------------------------ */
  function initApp() {
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasGSAP = typeof window.gsap !== 'undefined';

    let smoother = null;

    if (hasGSAP) {
      const plugins = [];
      if (window.ScrollTrigger) plugins.push(window.ScrollTrigger);
      if (window.ScrollSmoother) plugins.push(window.ScrollSmoother);
      if (window.SplitText) plugins.push(window.SplitText);
      if (window.Draggable) plugins.push(window.Draggable);
      if (window.Flip) plugins.push(window.Flip);
      if (plugins.length) {
        window.gsap.registerPlugin(...plugins);
      }
    }

    /* ----------------------------------------------------------------------
       Helper: Smooth Anchor & Programmatic Scroll
       ---------------------------------------------------------------------- */
    function scrollToElement(selector) {
      const target = typeof selector === 'string' ? document.querySelector(selector) : selector;
      if (!target) return;
      if (smoother && !prefersReduced) {
        smoother.scrollTo(target, true, 'top 84px');
      } else {
        target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      }
    }

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (event) => {
        const href = link.getAttribute('href');
        if (!href || href === '#' || href === '#privacy-policy') return;
        const target = document.querySelector(href);
        if (!target) return;
        event.preventDefault();
        scrollToElement(target);
      });
    });

    /* ----------------------------------------------------------------------
       Mobile Bootstrap Offcanvas Focus Return & Link Close
       ---------------------------------------------------------------------- */
    const offcanvasEl = document.getElementById('mobileNavOffcanvas');
    const menuTrigger = document.getElementById('mobileMenuTrigger');

    if (offcanvasEl) {
      offcanvasEl.addEventListener('hidden.bs.offcanvas', () => {
        if (menuTrigger && window.getComputedStyle(menuTrigger).display !== 'none') {
          menuTrigger.focus();
        }
      });

      offcanvasEl.querySelectorAll('[data-offcanvas-link]').forEach((link) => {
        link.addEventListener('click', (event) => {
          const href = link.getAttribute('href');
          if (href && href.startsWith('#')) {
            event.preventDefault();
          }
          if (window.bootstrap && window.bootstrap.Offcanvas) {
            const instance = window.bootstrap.Offcanvas.getInstance(offcanvasEl);
            if (instance) instance.hide();
          }
          if (href && href.startsWith('#')) {
            window.setTimeout(() => scrollToElement(href), 220);
          }
        });
      });
    }

    /* ----------------------------------------------------------------------
       Team Cards Keyboard & Click Flip (All Viewports & Reduced Motion)
       ---------------------------------------------------------------------- */
    document.querySelectorAll('.team-card').forEach((cardBtn) => {
      cardBtn.addEventListener('click', () => {
        const nextState = !cardBtn.classList.contains('is-flipped');
        cardBtn.classList.toggle('is-flipped', nextState);
        cardBtn.setAttribute('aria-pressed', String(nextState));
      });
    });

    /* ----------------------------------------------------------------------
       Callback Form Expansion, Loan Preselection & Inline Validation
       ---------------------------------------------------------------------- */
    const applyToggleBtn = document.getElementById('applyToggleBtn');
    const callbackPanel = document.getElementById('callbackFormPanel');
    const callbackForm = document.getElementById('callbackForm');
    const callbackSuccess = document.getElementById('callbackSuccess');
    const callbackSummary = document.getElementById('callbackSummary');
    const callbackResetBtn = document.getElementById('callbackResetBtn');
    const cbName = document.getElementById('cbName');
    const cbPhone = document.getElementById('cbPhone');
    const cbLoanType = document.getElementById('cbLoanType');
    const cbAmount = document.getElementById('cbAmount');

    function openCallbackForm(preselectedLoan) {
      if (!callbackPanel) return;
      callbackPanel.classList.add('is-open');
      if (applyToggleBtn) {
        applyToggleBtn.setAttribute('aria-expanded', 'true');
      }
      if (callbackForm && callbackSuccess) {
        callbackForm.hidden = false;
        callbackSuccess.hidden = true;
      }
      if (preselectedLoan && cbLoanType) {
        cbLoanType.value = preselectedLoan;
        clearFieldError(cbLoanType, 'cbLoanTypeError');
      }
      if (hasGSAP && !prefersReduced) {
        window.gsap.fromTo(
          callbackPanel,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: 'power3.out',
            onComplete: () => {
              if (window.ScrollTrigger) window.ScrollTrigger.refresh();
            },
          }
        );
      }
      window.setTimeout(() => {
        if (cbName) cbName.focus({ preventScroll: true });
      }, 120);
    }

    function toggleCallbackForm() {
      if (!callbackPanel) return;
      const isOpen = callbackPanel.classList.contains('is-open');
      if (isOpen) {
        callbackPanel.classList.remove('is-open');
        if (applyToggleBtn) applyToggleBtn.setAttribute('aria-expanded', 'false');
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      } else {
        openCallbackForm();
      }
    }

    if (applyToggleBtn) {
      applyToggleBtn.addEventListener('click', toggleCallbackForm);
    }

    // Loan card & Hero "Apply" buttons scroll to Apply and preselect that loan product
    document.querySelectorAll('[data-apply-loan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const loanName = btn.getAttribute('data-apply-loan');
        openCallbackForm(loanName);
        scrollToElement('#apply');
      });
    });

    // Header & Offcanvas "Apply Now" links also reveal the callback form when arriving at #apply
    document.querySelectorAll('[data-scroll-apply]').forEach((link) => {
      link.addEventListener('click', () => {
        openCallbackForm();
      });
    });

    // Privacy policy placeholder link (no alert)
    const privacyLink = document.getElementById('privacyLink');
    if (privacyLink) {
      privacyLink.addEventListener('click', (event) => {
        event.preventDefault();
        scrollToElement('#siteFooter');
      });
    }

    function setFieldError(inputEl, errorId, message) {
      const errEl = document.getElementById(errorId);
      if (inputEl) inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (errEl) errEl.textContent = message || '';
    }

    function clearFieldError(inputEl, errorId) {
      setFieldError(inputEl, errorId, '');
    }

    if (cbName) cbName.addEventListener('input', () => clearFieldError(cbName, 'cbNameError'));
    if (cbPhone) cbPhone.addEventListener('input', () => clearFieldError(cbPhone, 'cbPhoneError'));
    if (cbLoanType) {
      cbLoanType.addEventListener('change', () => clearFieldError(cbLoanType, 'cbLoanTypeError'));
    }
    if (cbAmount) cbAmount.addEventListener('input', () => clearFieldError(cbAmount, 'cbAmountError'));

    if (callbackForm) {
      callbackForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const result = validateCallbackForm({
          name: cbName ? cbName.value : '',
          phone: cbPhone ? cbPhone.value : '',
          loanType: cbLoanType ? cbLoanType.value : '',
          amount: cbAmount ? cbAmount.value : '',
        });

        setFieldError(cbName, 'cbNameError', result.errors.name);
        setFieldError(cbPhone, 'cbPhoneError', result.errors.phone);
        setFieldError(cbLoanType, 'cbLoanTypeError', result.errors.loanType);
        setFieldError(cbAmount, 'cbAmountError', result.errors.amount);

        if (!result.valid) {
          const firstInvalid = callbackForm.querySelector('[aria-invalid="true"]');
          if (firstInvalid) firstInvalid.focus();
          return;
        }

        // TODO: replace with form endpoint
        // Example: fetch('/api/callback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result.normalized) });

        callbackForm.hidden = true;
        if (callbackSuccess) {
          callbackSuccess.hidden = false;
          if (callbackSummary) {
            callbackSummary.textContent =
              'Request logged for ' +
              result.normalized.loanType +
              ' (₹' +
              result.normalized.amount.toLocaleString('en-IN') +
              ').';
          }
          const tickPath = document.getElementById('callbackTickPath');
          if (tickPath && hasGSAP && !prefersReduced) {
            const len = tickPath.getTotalLength();
            window.gsap.set(tickPath, { strokeDasharray: len, strokeDashoffset: len });
            window.gsap.to(tickPath, {
              strokeDashoffset: 0,
              duration: 0.75,
              ease: 'power3.out',
            });
          }
        }
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      });
    }

    if (callbackResetBtn && callbackForm && callbackSuccess) {
      callbackResetBtn.addEventListener('click', () => {
        callbackForm.reset();
        callbackForm.hidden = false;
        callbackSuccess.hidden = true;
        if (cbName) cbName.focus();
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      });
    }

    /* ----------------------------------------------------------------------
       3. GSAP Motion Choreography (Respects prefers-reduced-motion)
       ---------------------------------------------------------------------- */
    if (!hasGSAP || prefersReduced) {
      return;
    }

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    const mm = gsap.matchMedia();

    /* --- Shared Non-Reduced Animations (All Breakpoints) --- */
    // Nav bottom 2px red progress hairline
    const navProgress = document.querySelector('.nav-pill__progress');
    if (navProgress && ScrollTrigger) {
      gsap.fromTo(
        navProgress,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            start: 0,
            end: 'max',
            scrub: true,
          },
        }
      );
    }

    // Wait for web fonts (max 600ms timeout) before running SplitText so glyph metrics are exact
    const fontsReadyPromise =
      document.fonts && document.fonts.ready
        ? Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 600)),
          ])
        : Promise.resolve();

    // Hero SplitText entrance on load
    const heroLeft = document.getElementById('heroHeadlineLeft');
    const heroRight = document.getElementById('heroHeadlineRight');
    if (heroLeft && heroRight && window.SplitText) {
      fontsReadyPromise.then(() => {
        const splitHero = new window.SplitText([heroLeft, heroRight], { type: 'chars,words' });
        gsap.from(splitHero.chars, {
          yPercent: 100,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.02,
          clearProps: 'transform,opacity',
        });
      });
    }

    // Why Us compact cards flip up (all viewports)
    const whyCards = gsap.utils.toArray('.why-card');
    if (whyCards.length && ScrollTrigger) {
      gsap.from(whyCards, {
        rotateX: -40,
        y: 36,
        opacity: 0,
        transformPerspective: 900,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.1,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#whyCardsGrid',
          start: 'top 80%',
          once: true,
        },
      });
    }

    // About 4 cards stack in from below
    const aboutCards = gsap.utils.toArray('.about-card');
    if (aboutCards.length && ScrollTrigger) {
      gsap.from(aboutCards, {
        y: 80,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#aboutCardsGrid',
          start: 'top 80%',
          once: true,
        },
      });
    }

    // Section 5: Businesses Endless Marquee Rows (opposite directions + velocity push + pause)
    const bizTrack1 = document.getElementById('bizTrack1');
    const bizTrack2 = document.getElementById('bizTrack2');
    const bizPauseBtn = document.getElementById('businessesPauseBtn');

    if (bizTrack1 && bizTrack2) {
      const bizTween1 = gsap.to(bizTrack1, {
        xPercent: -50,
        duration: 34,
        ease: 'none',
        repeat: -1,
      });
      const bizTween2 = gsap.fromTo(
        bizTrack2,
        { xPercent: -50 },
        {
          xPercent: 0,
          duration: 36,
          ease: 'none',
          repeat: -1,
        }
      );

      let bizUserPaused = false;
      const bizHoverState = { left: false, right: false };

      function syncBizPlayback() {
        if (bizUserPaused) {
          bizTween1.pause();
          bizTween2.pause();
          return;
        }
        if (bizHoverState.left) bizTween1.pause();
        else bizTween1.play();

        if (bizHoverState.right) bizTween2.pause();
        else bizTween2.play();
      }

      const row1Wrap = bizTrack1.closest('.biz-marquee-viewport');
      const row2Wrap = bizTrack2.closest('.biz-marquee-viewport');

      if (row1Wrap) {
        row1Wrap.addEventListener('mouseenter', () => {
          bizHoverState.left = true;
          syncBizPlayback();
        });
        row1Wrap.addEventListener('mouseleave', () => {
          bizHoverState.left = false;
          syncBizPlayback();
        });
        row1Wrap.addEventListener('focusin', () => {
          bizHoverState.left = true;
          syncBizPlayback();
        });
        row1Wrap.addEventListener('focusout', () => {
          bizHoverState.left = false;
          syncBizPlayback();
        });
      }

      if (row2Wrap) {
        row2Wrap.addEventListener('mouseenter', () => {
          bizHoverState.right = true;
          syncBizPlayback();
        });
        row2Wrap.addEventListener('mouseleave', () => {
          bizHoverState.right = false;
          syncBizPlayback();
        });
        row2Wrap.addEventListener('focusin', () => {
          bizHoverState.right = true;
          syncBizPlayback();
        });
        row2Wrap.addEventListener('focusout', () => {
          bizHoverState.right = false;
          syncBizPlayback();
        });
      }

      if (bizPauseBtn) {
        bizPauseBtn.addEventListener('click', () => {
          bizUserPaused = !bizUserPaused;
          bizPauseBtn.setAttribute('aria-pressed', String(bizUserPaused));
          bizPauseBtn.innerHTML = bizUserPaused
            ? '<i class="fa-solid fa-play" aria-hidden="true"></i><span>Play</span>'
            : '<i class="fa-solid fa-pause" aria-hidden="true"></i><span>Pause</span>';
          syncBizPlayback();
        });
      }

      // Scroll velocity boosts speed & reverses direction, returning to 1 over 0.6s
      if (ScrollTrigger) {
        let velocityReset = null;
        ScrollTrigger.create({
          trigger: '#businesses',
          start: 'top bottom',
          end: 'bottom top',
          onUpdate(self) {
            if (bizUserPaused) return;
            const vel = self.getVelocity();
            if (Math.abs(vel) < 40) return;
            const boost = gsap.utils.clamp(-4, 4, vel / 450);
            const targetScale = boost >= 0 ? Math.max(1, boost) : Math.min(-1, boost);
            gsap.to([bizTween1, bizTween2], {
              timeScale: targetScale,
              duration: 0.15,
              overwrite: 'auto',
            });
            if (velocityReset) velocityReset.kill();
            velocityReset = gsap.delayedCall(0.12, () => {
              gsap.to([bizTween1, bizTween2], {
                timeScale: 1,
                duration: 0.6,
                ease: 'power2.out',
                overwrite: 'auto',
              });
            });
          },
        });
      }
    }

    // Section 6: Banks Twin Logo Marquees (40s cycle, opposite directions, pause control)
    const banksTrack1 = document.getElementById('banksTrack1');
    const banksTrack2 = document.getElementById('banksTrack2');
    const banksPauseBtn = document.getElementById('banksPauseBtn');

    if (banksTrack1 && banksTrack2) {
      const banksTween1 = gsap.to(banksTrack1, {
        xPercent: -50,
        duration: 40,
        ease: 'none',
        repeat: -1,
      });
      const banksTween2 = gsap.fromTo(
        banksTrack2,
        { xPercent: -50 },
        {
          xPercent: 0,
          duration: 40,
          ease: 'none',
          repeat: -1,
        }
      );

      let banksUserPaused = false;
      const banksStage = document.getElementById('banksTiltStage');

      if (banksStage) {
        banksStage.addEventListener('mouseenter', () => {
          if (!banksUserPaused) {
            banksTween1.pause();
            banksTween2.pause();
          }
        });
        banksStage.addEventListener('mouseleave', () => {
          if (!banksUserPaused) {
            banksTween1.play();
            banksTween2.play();
          }
        });
        banksStage.addEventListener('focusin', () => {
          if (!banksUserPaused) {
            banksTween1.pause();
            banksTween2.pause();
          }
        });
        banksStage.addEventListener('focusout', () => {
          if (!banksUserPaused) {
            banksTween1.play();
            banksTween2.play();
          }
        });
      }

      if (banksPauseBtn) {
        banksPauseBtn.addEventListener('click', () => {
          banksUserPaused = !banksUserPaused;
          banksPauseBtn.setAttribute('aria-pressed', String(banksUserPaused));
          banksPauseBtn.innerHTML = banksUserPaused
            ? '<i class="fa-solid fa-play" aria-hidden="true"></i><span>Play</span>'
            : '<i class="fa-solid fa-pause" aria-hidden="true"></i><span>Pause</span>';
          if (banksUserPaused) {
            banksTween1.pause();
            banksTween2.pause();
          } else {
            banksTween1.play();
            banksTween2.play();
          }
        });
      }
    }

    /* --- Tablet & Desktop (>= 768px): The Signature Flow Line --- */
    mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
      const flowBar = document.querySelector('.flow-line__bar');
      const flowDot = document.querySelector('.flow-line__dot');
      if (!flowBar || !ScrollTrigger) return;

      gsap.set(flowBar, { scaleY: 0 });
      if (flowDot) gsap.set(flowDot, { y: 0 });

      ScrollTrigger.create({
        start: 0,
        end: 'max',
        scrub: true,
        onUpdate(self) {
          gsap.set(flowBar, { scaleY: self.progress });
          if (flowDot) {
            gsap.set(flowDot, { y: self.progress * window.innerHeight });
          }
        },
      });
    });

    /* --- Mobile & Tablet (< 992px): Vertical Timeline Line & Clean Reveals --- */
    mm.add('(max-width: 991.98px) and (prefers-reduced-motion: no-preference)', () => {
      const verticalLine = document.getElementById('howVerticalLine');
      if (verticalLine && ScrollTrigger) {
        gsap.fromTo(
          verticalLine,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: '#how-it-works',
              start: 'top 75%',
              end: 'bottom 65%',
              scrub: 1,
            },
          }
        );
      }

      // Reveal loan cards counter dynamically on mobile scroll
      const counterTrack = document.getElementById('loansCounterTrack');
      const slots = gsap.utils.toArray('.loan-card-slot');
      if (counterTrack && slots.length && ScrollTrigger) {
        slots.forEach((slot, idx) => {
          ScrollTrigger.create({
            trigger: slot,
            start: 'top 55%',
            end: 'bottom 55%',
            onEnter: () => gsap.to(counterTrack, { yPercent: -(idx * (100 / slots.length)), duration: 0.35, ease: 'power3.out' }),
            onEnterBack: () => gsap.to(counterTrack, { yPercent: -(idx * (100 / slots.length)), duration: 0.35, ease: 'power3.out' }),
          });
        });
      }
    });

    /* --- Desktop (>= 992px): ScrollSmoother + 4 Pinned Scenes + Scrubbed Motion --- */
    mm.add('(min-width: 992px) and (prefers-reduced-motion: no-preference)', () => {
      // 1. ScrollSmoother
      if (window.ScrollSmoother) {
        document.documentElement.classList.add('has-smoother');
        smoother = window.ScrollSmoother.create({
          wrapper: '#smooth-wrapper',
          content: '#smooth-content',
          smooth: 1.1,
          effects: true,
        });
      }

      // 2. Nav Pill Contraction after 80px scroll
      const navPill = document.querySelector('.nav-pill');
      const navLinksWrap = document.getElementById('navLinksWrap');
      let isNavContracted = false;

      if (navPill && navLinksWrap && ScrollTrigger) {
        const naturalLinksWidth = navLinksWrap.scrollWidth;
        gsap.set(navLinksWrap, { maxWidth: naturalLinksWidth, opacity: 1 });

        ScrollTrigger.create({
          start: 80,
          end: 'max',
          onEnter() {
            if (isNavContracted) return;
            isNavContracted = true;
            gsap.to(navPill, {
              maxWidth: 780,
              paddingTop: 8,
              paddingBottom: 8,
              paddingLeft: 18,
              paddingRight: 10,
              duration: 0.4,
              ease: 'power3.out',
            });
            gsap.to(navLinksWrap, {
              maxWidth: 0,
              opacity: 0,
              duration: 0.4,
              ease: 'power3.out',
            });
          },
          onLeaveBack() {
            if (!isNavContracted) return;
            isNavContracted = false;
            gsap.to(navPill, {
              maxWidth: 1140,
              paddingTop: 10,
              paddingBottom: 10,
              paddingLeft: 20,
              paddingRight: 14,
              duration: 0.4,
              ease: 'power3.out',
            });
            gsap.to(navLinksWrap, {
              maxWidth: naturalLinksWidth,
              opacity: 1,
              duration: 0.4,
              ease: 'power3.out',
            });
          },
        });
      }

      // 3. PIN 1: HERO — Scroll-Expanding Image (pinned 150%)
      const heroMediaFrame = document.getElementById('heroMediaFrame');
      const heroImage = document.getElementById('heroImage');
      const heroScrim = document.getElementById('heroScrim');
      const heroOverlayCopy = document.getElementById('heroOverlayCopy');
      const heroCtaRow = document.getElementById('heroCtaRow');
      const heroAvailabilityCard = document.getElementById('heroAvailabilityCard');

      if (heroMediaFrame && ScrollTrigger) {
        const heroTl = gsap.timeline({
          scrollTrigger: {
            trigger: '#hero',
            start: 'top top',
            end: '+=150%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
          },
        });

        heroTl
          .fromTo(
            heroMediaFrame,
            { clipPath: 'inset(14% 31% 24% 31% round 20px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1, ease: 'none' },
            0
          )
          .fromTo(heroImage, { scale: 1.08 }, { scale: 1, duration: 1, ease: 'none' }, 0)
          .to(heroLeft, { xPercent: -60, opacity: 0, duration: 0.55, ease: 'power1.in' }, 0)
          .to(heroRight, { xPercent: 60, opacity: 0, duration: 0.55, ease: 'power1.in' }, 0)
          .to(heroCtaRow, { y: 24, opacity: 0, duration: 0.4, ease: 'power1.in' }, 0);

        if (heroAvailabilityCard) {
          heroTl.to(
            heroAvailabilityCard,
            { xPercent: 45, opacity: 0, duration: 0.45, ease: 'power1.in' },
            0
          );
        }

        heroTl
          .fromTo(heroScrim, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'none' }, 0.45)
          .fromTo(
            heroOverlayCopy,
            { opacity: 0, y: 30 },
            { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' },
            0.55
          );
      }

      // 4. WHY US — Scrubbed SplitText Word Fill (no pin)
      const manifestoEl = document.getElementById('manifestoText');
      let manifestoSplit = null;
      let isDesktopCleanedUp = false;
      if (manifestoEl && window.SplitText && ScrollTrigger) {
        fontsReadyPromise.then(() => {
          if (isDesktopCleanedUp) return;
          manifestoSplit = new window.SplitText(manifestoEl, { type: 'words' });
          const words = manifestoSplit.words;
          gsap.set(words, { color: '#c9d3df' });

          const manifestoTl = gsap.timeline({
            scrollTrigger: {
              trigger: manifestoEl,
              start: 'top 82%',
              end: 'bottom 42%',
              scrub: 1,
            },
          });

          words.forEach((word, i) => {
            const isAccent = Boolean(word.closest('.manifesto-accent'));
            manifestoTl.to(
              word,
              {
                color: isAccent ? '#ee2329' : '#012a56',
                duration: 0.35,
                ease: 'none',
              },
              i * 0.04
            );
          });
        });
      }

      // 5. PIN 2: LOANS — Stacking Cards + Rolling Counter
      const loansStack = document.getElementById('loansStack');
      const loansCounter = document.getElementById('loansCounter');
      const loansCounterTrack = document.getElementById('loansCounterTrack');
      const loanSlots = gsap.utils.toArray('.loan-card-slot');

      if (loansStack && loanSlots.length && ScrollTrigger) {
        // Keep the counter fixed in section's top-right while scrolling through the stack
        if (loansCounter) {
          ScrollTrigger.create({
            trigger: '#loansHeaderBar',
            start: 'top 92px',
            endTrigger: loansStack,
            end: 'bottom 88%',
            pin: loansCounter,
            pinSpacing: false,
          });
        }

        function setCounterIndex(idx) {
          if (!loansCounterTrack) return;
          gsap.to(loansCounterTrack, {
            yPercent: -(idx * (100 / loanSlots.length)),
            duration: 0.4,
            ease: 'power3.out',
            overwrite: 'auto',
          });
        }

        loanSlots.forEach((slot, idx) => {
          const cardEl = slot.querySelector('.loan-card');
          const isLast = idx === loanSlots.length - 1;

          // Pin each card 100px below top; next card slides smoothly over it
          ScrollTrigger.create({
            trigger: slot,
            start: 'top 100px',
            endTrigger: loansStack,
            end: 'bottom bottom',
            pin: true,
            pinSpacing: false,
            onEnter: () => setCounterIndex(idx),
            onEnterBack: () => setCounterIndex(idx),
          });

          // Covered cards scale to 0.92 and dim smoothly from brightness(1) to brightness(0.8)
          if (!isLast && cardEl) {
            const nextSlot = loanSlots[idx + 1];
            gsap.fromTo(
              cardEl,
              {
                scale: 1,
                filter: 'brightness(1)',
              },
              {
                scale: 0.92,
                filter: 'brightness(0.8)',
                ease: 'none',
                scrollTrigger: {
                  trigger: nextSlot,
                  start: 'top 92%',
                  end: 'top 100px',
                  scrub: 1,
                },
              }
            );
          }
        });
      }

      // 6. PIN 3: HOW IT WORKS — Horizontal Pinned Track (3 steps, snap, step 2 docs, step 3 tick)
      const howViewport = document.getElementById('howViewport');
      const howTrack = document.getElementById('howTrack');
      const howLine = document.getElementById('howHorizontalLine');

      if (howViewport && howTrack && ScrollTrigger) {
        const horizTween = gsap.to(howTrack, {
          x: () => -(howTrack.scrollWidth - window.innerWidth),
          ease: 'none',
          scrollTrigger: {
            trigger: howViewport,
            start: 'top top',
            end: '+=300%',
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
            snap: {
              snapTo: 1 / (3 - 1),
              duration: 0.4,
              ease: 'power2.inOut',
            },
          },
        });

        // Red line fills across numerals
        if (howLine) {
          gsap.fromTo(
            howLine,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: howViewport,
                start: 'top top',
                end: '+=300%',
                scrub: 1,
              },
            }
          );
        }

        // Step 2: 4 document icons fly into folder + folder lid closes
        const flyDocs = gsap.utils.toArray('[data-fly-doc]');
        const folderLid = document.getElementById('step2FolderLid');
        const step2Stage = document.getElementById('step2Stage');

        if (flyDocs.length && step2Stage) {
          const step2Tl = gsap.timeline({
            scrollTrigger: {
              trigger: step2Stage,
              containerAnimation: horizTween,
              start: 'left 80%',
              end: 'center 52%',
              scrub: 1,
            },
          });

          const docTargets = [
            { x: 118, y: 125, rotate: 12 },
            { x: 40, y: 132, rotate: -8 },
            { x: -40, y: 132, rotate: 8 },
            { x: -118, y: 125, rotate: -12 },
          ];

          flyDocs.forEach((doc, idx) => {
            const t = docTargets[idx] || { x: 0, y: 120, rotate: 0 };
            step2Tl.to(
              doc,
              {
                x: t.x,
                y: t.y,
                rotation: t.rotate,
                scale: 0.55,
                opacity: 0,
                duration: 0.45,
                ease: 'power2.in',
              },
              idx * 0.1
            );
          });

          if (folderLid) {
            step2Tl.to(
              folderLid,
              {
                rotateX: 0,
                opacity: 1,
                duration: 0.35,
                ease: 'power2.out',
              },
              0.55
            );
          }
        }

        // Step 3: SVG tick draws via stroke-dashoffset
        const step3Tick = document.getElementById('step3TickPath');
        const step3Stage = document.getElementById('step3Stage');
        if (step3Tick && step3Stage) {
          const tickLen = step3Tick.getTotalLength();
          gsap.set(step3Tick, { strokeDasharray: tickLen, strokeDashoffset: tickLen });
          gsap.to(step3Tick, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: step3Stage,
              containerAnimation: horizTween,
              start: 'left 78%',
              end: 'center 52%',
              scrub: 1,
            },
          });
        }
      }

      // 7. BANKS — Tilt Straightening (-3deg -> 0deg)
      const banksStage = document.getElementById('banksTiltStage');
      if (banksStage && ScrollTrigger) {
        gsap.fromTo(
          banksStage,
          { rotation: -3 },
          {
            rotation: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: '#banks',
              start: 'top bottom',
              end: 'center center',
              scrub: 1,
            },
          }
        );
      }

      // 8. ABOUT — Center Clip-Path Mask Reveal + Scale 1.2 -> 1
      const aboutMask = document.getElementById('aboutMask');
      const aboutImage = document.getElementById('aboutImage');
      if (aboutMask && aboutImage && ScrollTrigger) {
        gsap.fromTo(
          aboutMask,
          { clipPath: 'inset(30% 30% 30% 30% round 20px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            ease: 'none',
            scrollTrigger: {
              trigger: aboutMask,
              start: 'top 90%',
              end: 'center center',
              scrub: 1,
            },
          }
        );

        gsap.fromTo(
          aboutImage,
          { scale: 1.2 },
          {
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: aboutMask,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1,
            },
          }
        );
      }

      // 9. PIN 4: TEAM — Fanned Deck into 4-Column Grid (pinned 150%)
      const teamGrid = document.getElementById('teamGrid');
      const teamSlots = gsap.utils.toArray('.team-card-slot');

      if (teamGrid && teamSlots.length && ScrollTrigger) {
        function getFanDeltas(slot, idx) {
          const gridRect = teamGrid.getBoundingClientRect();
          const slotRect = slot.getBoundingClientRect();
          const deckCenterX = gridRect.left + gridRect.width / 2;
          const deckCenterY = gridRect.bottom - slotRect.height * 0.55;
          const cardCenterX = slotRect.left + slotRect.width / 2;
          const cardCenterY = slotRect.top + slotRect.height / 2;
          const fan = computeFanCardStyle(idx, teamSlots.length);

          return {
            x: deckCenterX - cardCenterX + fan.xSpread,
            y: deckCenterY - cardCenterY + fan.yArc,
            rotation: fan.rotation,
            zIndex: fan.zIndex,
          };
        }

        // Compute once against clean un-transformed grid layout
        const initialOffsets = teamSlots.map((slot, idx) => getFanDeltas(slot, idx));

        const teamTl = gsap.timeline({
          scrollTrigger: {
            trigger: '#team',
            start: 'top top',
            end: '+=150%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
          },
        });

        teamSlots.forEach((slot, idx) => {
          const d = initialOffsets[idx];
          teamTl.fromTo(
            slot,
            {
              x: d.x,
              y: d.y,
              rotation: d.rotation,
              scale: 0.88,
              zIndex: d.zIndex,
            },
            {
              x: 0,
              y: 0,
              rotation: 0,
              scale: 1,
              zIndex: 1,
              duration: 0.75,
              ease: 'power2.out',
            },
            idx * 0.05
          );
        });
      }

      // 10. APPLY — Red-to-Blue Curtain Wipe + Headline Scale + Magnetic Buttons
      const redCurtain = document.getElementById('applyCurtainRed');
      const blueCurtain = document.getElementById('applyCurtainBlue');
      const applyHeadline = document.querySelector('.apply-headline');

      if (redCurtain && blueCurtain && ScrollTrigger) {
        const applyTl = gsap.timeline({
          scrollTrigger: {
            trigger: '#apply',
            start: 'top 90%',
            end: 'top 15%',
            scrub: 1,
          },
        });

        applyTl
          .fromTo(redCurtain, { yPercent: 100 }, { yPercent: 0, duration: 0.9, ease: 'power3.out' }, 0)
          .fromTo(blueCurtain, { yPercent: 100 }, { yPercent: 0, duration: 0.9, ease: 'power3.out' }, 0.15)
          .fromTo(
            applyHeadline,
            { scale: 0.8, opacity: 0.4 },
            { scale: 1, opacity: 1, duration: 0.9, ease: 'power3.out' },
            0.2
          );
      }

      // Magnetic pull (up to 10px toward cursor)
      const magneticCleanups = [];
      document.querySelectorAll('.btn-magnetic').forEach((btn) => {
        function onMove(e) {
          const rect = btn.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const relY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          gsap.to(btn, {
            x: gsap.utils.clamp(-10, 10, relX * 10),
            y: gsap.utils.clamp(-10, 10, relY * 10),
            duration: 0.28,
            ease: 'power3.out',
          });
        }
        function onLeave() {
          gsap.to(btn, { x: 0, y: 0, duration: 0.35, ease: 'power3.out' });
        }
        btn.addEventListener('mousemove', onMove);
        btn.addEventListener('mouseleave', onLeave);
        magneticCleanups.push(() => {
          btn.removeEventListener('mousemove', onMove);
          btn.removeEventListener('mouseleave', onLeave);
          gsap.set(btn, { x: 0, y: 0 });
        });
      });

      // 11. FOOTER — Fixed Uncover Reveal (NOT a pin) + SplitText Wordmark Rise
      const footerEl = document.getElementById('siteFooter');
      const footerSpacer = document.getElementById('footerRevealSpacer');
      const footerWordmark = document.getElementById('footerWordmark');
      let wordmarkSplit = null;

      function syncFooterHeight() {
        if (!footerEl || !footerSpacer) return;
        const h = Math.ceil(footerEl.getBoundingClientRect().height);
        footerSpacer.style.height = h + 'px';
      }

      if (footerEl && footerSpacer) {
        document.documentElement.classList.add('has-footer-reveal');
        syncFooterHeight();
        window.addEventListener('resize', syncFooterHeight);

        if (footerWordmark && window.SplitText && ScrollTrigger) {
          fontsReadyPromise.then(() => {
            if (isDesktopCleanedUp) return;
            wordmarkSplit = new window.SplitText(footerWordmark, { type: 'chars' });
            gsap.from(wordmarkSplit.chars, {
              yPercent: 90,
              opacity: 0,
              duration: 0.85,
              ease: 'power3.out',
              stagger: 0.04,
              scrollTrigger: {
                trigger: footerSpacer,
                start: 'top 95%',
                end: 'bottom bottom',
                scrub: 1,
              },
            });
          });
        }
      }

      // Refresh ScrollTrigger once fonts settle
      fontsReadyPromise.then(() => {
        if (isDesktopCleanedUp) return;
        syncFooterHeight();
        if (ScrollTrigger) ScrollTrigger.refresh();
      });

      return () => {
        isDesktopCleanedUp = true;
        window.removeEventListener('resize', syncFooterHeight);
        document.documentElement.classList.remove('has-footer-reveal', 'has-smoother');
        if (footerSpacer) footerSpacer.style.height = '';
        if (manifestoSplit) manifestoSplit.revert();
        if (wordmarkSplit) wordmarkSplit.revert();
        magneticCleanups.forEach((fn) => fn());
        if (smoother) {
          smoother.kill();
          smoother = null;
        }
      };
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
