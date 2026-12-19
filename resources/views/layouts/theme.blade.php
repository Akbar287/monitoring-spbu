<script>
    (function () {
        var key = 'spbu-theme';
        var system = window.matchMedia('(prefers-color-scheme: dark)');
        var root = document.documentElement;

        function normalize(value) {
            return value === 'light' || value === 'dark' ? value : 'system';
        }

        function readPreference() {
            try {
                return normalize(localStorage.getItem(key));
            } catch (error) {
                return 'system';
            }
        }

        var preference = readPreference();

        function resolvedTheme() {
            return preference === 'system' ? (system.matches ? 'dark' : 'light') : preference;
        }

        function syncButtons() {
            document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
                button.setAttribute('aria-pressed', String(button.dataset.themeChoice === preference));
            });
            var dark = resolvedTheme() === 'dark';
            var label = dark ? 'Gunakan mode terang' : 'Gunakan mode gelap';
            document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
                button.setAttribute('aria-label', label);
                button.setAttribute('title', label);
                button.innerHTML = '<i class="fas fa-' + (dark ? 'sun' : 'moon') + '"></i>';
            });
        }

        function apply() {
            var theme = resolvedTheme();
            root.dataset.theme = theme;
            root.style.colorScheme = theme;
            syncButtons();
            window.dispatchEvent(new Event('spbu-theme-change'));
            return theme;
        }

        function setPreference(value) {
            preference = normalize(value);
            try {
                localStorage.setItem(key, preference);
            } catch (error) {}
            return apply();
        }

        window.spbuTheme = {
            get: resolvedTheme,
            getPreference: function () { return preference; },
            set: setPreference,
            toggle: function () { return setPreference(resolvedTheme() === 'dark' ? 'light' : 'dark'); }
        };

        apply();

        system.addEventListener('change', function () {
            if (preference === 'system') apply();
        });
        window.addEventListener('storage', function (event) {
            if (event.key !== key && event.key !== null) return;
            preference = readPreference();
            apply();
        });
        document.addEventListener('DOMContentLoaded', function () {
            syncButtons();
            document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
                button.addEventListener('click', function () { setPreference(button.dataset.themeChoice); });
            });
            document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
                button.addEventListener('click', function (event) {
                    event.preventDefault();
                    window.spbuTheme.toggle();
                });
            });
        });
    })();
</script>
