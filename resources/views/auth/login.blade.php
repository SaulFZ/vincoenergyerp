<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VesCore</title>
    <link rel="shortcut icon" href="{{ asset('favicon.png') }}" type="image/x-icon">

    <!-- Enlace al archivo CSS externo -->
    <link href="{{ asset('assets/css/login/login.css') }}" rel="stylesheet">

    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://use.fontawesome.com/releases/v5.15.4/css/all.css">

    <script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js"></script>

    <script>
        // Si el navegador cancela una transición entre páginas, la página carga normal
        // sin animación: evitamos que ese aviso salga como error rojo en la consola
        window.addEventListener('unhandledrejection', (e) => {
            const r = e.reason;
            if (r && r.name === 'InvalidStateError' && /Transition was aborted/.test(r.message)) e.preventDefault();
        });
        ['pageswap', 'pagereveal'].forEach((type) => window.addEventListener(type, (e) => {
            const vt = e.viewTransition;
            if (vt) [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
        }));
    </script>
</head>

<body>

    <video autoplay muted loop playsinline id="video-bg">
        <source src="/assets/vid/fondov1.mp4" type="video/mp4">
    </video>

    <div class="login-wrapper">

        <div class="logo-container">
            <img src="{{ asset('assets/img/logovinco2.png') }}" alt="Vinco Energy" class="logo-img">
        </div>

        <h2 class="animate-text">Bienvenido a VesCore</h2>
        <p class="subtitle animate-text">Inicia sesión para continuar</p>

        <form id="loginForm" method="POST" action="{{ route('login') }}">
            @csrf

            <div class="input-group">
                <label>Usuario</label>
                <div class="field-wrapper">
                    <input type="text" class="custom-input" name="username" id="username" value="{{ old('username') }}"
                        placeholder="Ingresa tu usuario" required autocomplete="username">
                    <i class="fas fa-user input-icon"></i>
                </div>
            </div>

            <div class="input-group">
                <label>Contraseña</label>
                <div class="field-wrapper">
                    <input type="password" class="custom-input" name="password" id="password" placeholder="••••••••"
                        required autocomplete="current-password">
                    <i class="fas fa-lock input-icon"></i>
                    <i class="fas fa-eye-slash toggle-pass" id="eyeIcon"></i>
                </div>
            </div>

            <button type="submit" class="btn-login">
                <span>INGRESAR</span>
                <div class="spinner"></div>
            </button>

            <div class="forgot-container">
                <a href="#" id="forgotPasswordLink" class="forgot-link">
                    <i class="fas fa-lock-open"></i> ¿Olvidaste tu contraseña?
                </a>
            </div>

        </form>

        <div class="footer-copyright">
            Vinco Energy &copy; <span id="yearSpan"></span> | Todos los derechos reservados
        </div>
    </div>

    <script>
        // --- 7. ANIMACIONES GSAP (CARGA MÁS RÁPIDA) ---
        window.addEventListener("load", () => {
            const tl = gsap.timeline();

            tl.to("#video-bg", {
                    duration: 1,
                    opacity: 1,
                    visibility: "visible",
                    ease: "power2.out"
                })
                .to(".login-wrapper", {
                    duration: 0.8,
                    opacity: 1,
                    y: 0,
                    visibility: "visible",
                    ease: "power3.out"
                }, "-=0.6")
                .from(".logo-img", {
                    duration: 0.7,
                    scale: 0.8,
                    opacity: 0,
                    ease: "back.out(1.7)"
                }, "-=0.5")
                .from(".animate-text", {
                    duration: 0.5,
                    y: 20,
                    opacity: 0,
                    stagger: 0.1,
                    ease: "power2.out"
                }, "-=0.4")
                .from(".input-group", {
                    duration: 0.5,
                    x: -30,
                    opacity: 0,
                    stagger: 0.15,
                    ease: "power2.out"
                }, "-=0.3")
                .from(".btn-login", {
                    duration: 0.5,
                    y: 20,
                    opacity: 0,
                    ease: "power2.out"
                }, "-=0.2")
                .from(".forgot-container, .footer-copyright", {
                    duration: 0.5,
                    opacity: 0,
                    ease: "power2.out"
                }, "-=0.3");
        });

        // Si vuelven con "Atrás" desde el splash, recarga para no ver el login a medio desvanecer
        window.addEventListener('pageshow', (e) => {
            if (e.persisted) window.location.reload();
        });

        $(document).ready(function() {

            // --- 0. RECARGA AUTOMÁTICA (Cada 15 Minutos) ---
            setTimeout(function() {
                window.location.reload();
            }, 900000);

            // --- 1. AÑO AUTOMÁTICO ---
            $('#yearSpan').text(new Date().getFullYear());

            // --- 2. INPUTS FOCUS ---
            function checkInputs() {
                $('.custom-input').each(function() {
                    if ($(this).val().length > 0) {
                        $(this).addClass('has-content');
                    } else {
                        $(this).removeClass('has-content');
                    }
                });
            }
            checkInputs();
            $('.custom-input').on('input change blur focus', checkInputs);
            setTimeout(checkInputs, 200);

            // --- 4. VER / OCULTAR CONTRASEÑA ---
            $('#eyeIcon').on('click', function() {
                let input = $('#password');
                let icon = $(this);
                if (input.attr('type') === 'password') {
                    input.attr('type', 'text');
                    icon.removeClass('fa-eye-slash').addClass('fa-eye');
                } else {
                    input.attr('type', 'password');
                    icon.removeClass('fa-eye').addClass('fa-eye-slash');
                }
            });

            // --- 5. LOGIN AJAX ---
            $('#loginForm').on('submit', function(e) {
                e.preventDefault();
                let btn = $('.btn-login');
                btn.addClass('loading').prop('disabled', true);

                $.ajax({
                    url: $(this).attr('action'),
                    method: 'POST',
                    data: $(this).serialize(),
                    dataType: 'json',
                    success: function(resp) {
                        if (resp.success) {
                            const splashUrl = "{{ route('splash') }}";

                            if ('CSSViewTransitionRule' in window) {
                                // Con transición: el logo se queda y "viaja" al splash,
                                // lo demás se desvanece
                                $('.login-wrapper').addClass('is-leaving');
                                gsap.to(".login-wrapper > *:not(.logo-container)", {
                                    duration: 0.3,
                                    opacity: 0,
                                    y: -10,
                                    ease: "power2.in"
                                });
                                gsap.to("#video-bg", {
                                    duration: 0.3,
                                    opacity: 0,
                                    ease: "power2.in"
                                });
                                setTimeout(() => {
                                    window.location.href = splashUrl;
                                }, 320);
                            } else {
                                // Sin transición (Firefox): salida de siempre
                                gsap.to(".login-wrapper", {
                                    duration: 0.5,
                                    opacity: 0,
                                    y: -20,
                                    ease: "power2.in"
                                });
                                setTimeout(() => {
                                    window.location.href = splashUrl;
                                }, 500);
                            }
                        } else {
                            showError(resp.message);
                            btn.removeClass('loading').prop('disabled', false);
                        }
                    },
                    error: function(xhr, status, error) {
                        btn.removeClass('loading').prop('disabled', false);

                        if (xhr.status === 419) {
                            window.location.reload();
                        } else if (xhr.status === 401) {
                            let response = xhr.responseJSON;
                            showError(response && response.message ? response.message : 'Credenciales inválidas.');
                        } else if (xhr.status === 422) {
                            let errors = xhr.responseJSON.errors;
                            let errorMsg = '';
                            for (let field in errors) {
                                errorMsg += errors[field][0] + '<br>';
                            }
                            showError(errorMsg || 'Por favor, llena los campos requeridos.');
                        } else {
                            console.error(error);
                            showError('Error de conexión al servidor.');
                        }
                    }
                });
            });

            function showError(msg) {
                gsap.fromTo(".login-wrapper", {
                    x: -10
                }, {
                    x: 10,
                    duration: 0.1,
                    repeat: 3,
                    yoyo: true,
                    ease: "power1.inOut"
                });

                Swal.fire({
                    icon: 'error',
                    title: 'Acceso Denegado',
                    text: msg || 'Credenciales incorrectas',
                    confirmButtonText: 'Reintentar',
                    confirmButtonColor: '#2c4285'
                });
            }

            // --- 6. RECUPERAR CONTRASEÑA ---
            let userEmail = '';
            $('#forgotPasswordLink').on('click', function(e) {
                e.preventDefault();
                Swal.fire({
                    title: 'Recuperar Cuenta',
                    html: '<p style="color:#64748b; font-size:14px;">Ingresa tu usuario:</p>',
                    input: 'text',
                    showCancelButton: true,
                    confirmButtonText: 'Buscar',
                    allowOutsideClick: false,
                    allowEscapeKey: false,
                    showLoaderOnConfirm: true,
                    preConfirm: (u) => {
                        if (!u) return Swal.showValidationMessage('Campo obligatorio');
                        return $.post("{{ route('password.getUserEmail') }}", {
                                _token: "{{ csrf_token() }}",
                                username: u
                            })
                            .catch(err => Swal.showValidationMessage('Usuario no encontrado'));
                    }
                }).then((res) => {
                    if (res.isConfirmed) {
                        userEmail = res.value.email;
                        Swal.fire({
                            html: `Enviar código a: <b>${res.value.maskedEmail}</b>`,
                            icon: 'question',
                            showCancelButton: true,
                            confirmButtonText: 'Enviar',
                            allowOutsideClick: false,
                            allowEscapeKey: false,
                            showLoaderOnConfirm: true,
                            preConfirm: () => $.post("{{ route('password.sendCode') }}", {
                                _token: "{{ csrf_token() }}",
                                email: userEmail
                            })
                        }).then((r2) => {
                            if (r2.isConfirmed) verifyCode();
                        });
                    }
                });
            });

            function verifyCode() {
                Swal.fire({
                    title: 'Verificación',
                    html: `<div class="otp-row"><input class="otp-inp" maxlength="1"><input class="otp-inp" maxlength="1"><input class="otp-inp" maxlength="1"><input class="otp-inp" maxlength="1"><input class="otp-inp" maxlength="1"><input class="otp-inp" maxlength="1"></div>`,
                    showCancelButton: true,
                    confirmButtonText: 'Validar',
                    allowOutsideClick: false,
                    allowEscapeKey: false,
                    didOpen: () => {
                        const i = document.querySelectorAll('.otp-inp');
                        i[0].focus();
                        i.forEach((el, idx) => {
                            el.addEventListener('input', function() {
                                this.value = this.value.replace(/\D/g, '');
                                if (this.value && idx < 5) i[idx + 1].focus();
                            });
                            el.addEventListener('keydown', function(e) {
                                if (e.key === 'Backspace' && !this.value && idx > 0) i[
                                    idx - 1].focus();
                            });
                        });
                    },
                    preConfirm: () => {
                        let c = '';
                        $('.otp-inp').each((_, e) => c += e.value);
                        if (c.length < 6) return Swal.showValidationMessage('Código incompleto');
                        return $.post("{{ route('password.verifyCode') }}", {
                            _token: "{{ csrf_token() }}",
                            email: userEmail,
                            code: c
                        }).then(r => r.redirect).catch(() => Swal.showValidationMessage(
                            'Código incorrecto'));
                    }
                }).then(r => {
                    if (r.isConfirmed && r.value) window.location.href = r.value;
                });
            }

            @if (session('success'))
                Swal.fire({
                    icon: 'success',
                    text: @json(session('success'))
                });
            @endif
            @if (session('error'))
                Swal.fire({
                    icon: 'error',
                    text: @json(session('error'))
                });
            @endif
        });
    </script>
</body>

</html>
