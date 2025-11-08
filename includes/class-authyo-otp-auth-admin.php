<?php
/**
 * The admin-specific functionality of the plugin.
 */

if (!defined('ABSPATH')) {
    exit;
}

class Authyo_OTP_Auth_Admin {
    /**
     * The single instance of the class.
     */
    private static $instance = null;
    
    private $version;
    
    /**
     * Main Instance.
     */
    public static function get_instance() {
        if (null === self::$instance) {
            self::$instance = new self();
            self::$instance->version = defined('AUTHYO_OTP_AUTH_VERSION') ? AUTHYO_OTP_AUTH_VERSION : '1.0.3';
        }
        return self::$instance;
    }
    
    /**
     * Constructor.
     */
    private function __construct() {
        add_action('admin_menu', array($this, 'add_plugin_menu'));
        add_action('admin_init', array($this, 'register_settings'));
        add_action('admin_enqueue_scripts', array($this, 'enqueue_admin_scripts'));
        add_action('admin_notices', array($this, 'check_credentials_notice'));
    }
    
    /**
     * Display admin notice if API credentials are not configured.
     *
     * @since 1.0.5
     */
    public function check_credentials_notice() {
        // Only show on admin pages
        if (!current_user_can('manage_options')) {
            return;
        }

        $client_id = get_option('authyo_otp_auth_client_id', '');
        $client_secret = get_option('authyo_otp_auth_client_secret', '');
        
        // Don't show on the settings page itself
        $screen = get_current_screen();
        if ($screen && strpos($screen->id, 'authyo-otp-authentication-for-woocommerce') !== false) {
            return;
        }
        
        if (empty($client_id) || empty($client_secret)) {
            ?>
            <div class="notice notice-warning is-dismissible">
                <p>
                    <strong><?php esc_html_e('Authyo OTP Authentication:', 'authyo-otp-authentication-for-woocommerce'); ?></strong>
                    <?php
                    /* translators: %s: URL to plugin settings page */
                    printf(
                        esc_html__('Please configure your API credentials in %s to enable OTP authentication.', 'authyo-otp-authentication-for-woocommerce'),
                        '<a href="' . esc_url(admin_url('admin.php?page=authyo-otp-authentication-for-woocommerce')) . '">' . esc_html__('plugin settings', 'authyo-otp-authentication-for-woocommerce') . '</a>'
                    );
                    ?>
                </p>
            </div>
            <?php
        }
        
        // Check if fallback is disabled (important for user experience)
        $fallback_enabled = get_option('authyo_otp_auth_fallback_enabled', 'yes');
        if ($fallback_enabled !== 'yes') {
            ?>
            <div class="notice notice-info is-dismissible">
                <p>
                    <strong><?php esc_html_e('Authyo OTP Authentication:', 'authyo-otp-authentication-for-woocommerce'); ?></strong>
                    <?php
                    /* translators: %s: URL to plugin settings page */
                    printf(
                        esc_html__('Fallback methods (SMS, WhatsApp, Voice) are currently disabled. Enable them in %s for better user experience.', 'authyo-otp-authentication-for-woocommerce'),
                        '<a href="' . esc_url(admin_url('admin.php?page=authyo-otp-authentication-for-woocommerce')) . '">' . esc_html__('plugin settings', 'authyo-otp-authentication-for-woocommerce') . '</a>'
                    );
                    ?>
                </p>
            </div>
            <?php
        }
    }
    
    /**
     * Add menu items.
     */
    public function add_plugin_menu() {
        add_menu_page(
            __('WC OTP Auth', 'authyo-otp-authentication-for-woocommerce'),
            __('WC OTP Auth', 'authyo-otp-authentication-for-woocommerce'),
            'manage_options',
            'authyo-otp-authentication-for-woocommerce',
            array($this, 'render_settings_page'),
            'dashicons-lock',
            56
        );
        
        add_submenu_page(
            'authyo-otp-authentication-for-woocommerce',
            __('Settings', 'authyo-otp-authentication-for-woocommerce'),
            __('Settings', 'authyo-otp-authentication-for-woocommerce'),
            'manage_options',
            'authyo-otp-authentication-for-woocommerce',
            array($this, 'render_settings_page')
        );
        
        add_submenu_page(
            'authyo-otp-authentication-for-woocommerce',
            __('OTP Logs', 'authyo-otp-authentication-for-woocommerce'),
            __('OTP Logs', 'authyo-otp-authentication-for-woocommerce'),
            'manage_options',
            'authyo-otp-authentication-for-woocommerce-logs',
            array($this, 'render_logs_page')
        );

        add_submenu_page(
            'authyo-otp-authentication-for-woocommerce',
            __('Shortcodes', 'authyo-otp-authentication-for-woocommerce'),
            __('Shortcodes', 'authyo-otp-authentication-for-woocommerce'),
            'manage_options',
            'authyo-otp-authentication-for-woocommerce-shortcodes',
            array($this, 'render_shortcodes_page')
        );
    }

    /**
     * Register plugin settings.
     */
    public function register_settings() {
        // Login settings
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_enable_login', array(
            'type' => 'string',
            'default' => 'yes',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Registration settings
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_enable_registration', array(
            'type' => 'string',
            'default' => 'yes',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // App ID
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_app_id', array(
            'type' => 'string',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Client ID
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_client_id', array(
            'type' => 'string',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Client Secret
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_client_secret', array(
            'type' => 'string',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Email enabled
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_email_enabled', array(
            'type' => 'string',
            'default' => 'yes',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // WhatsApp enabled
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_whatsapp_enabled', array(
            'type' => 'string',
            'default' => 'no',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // SMS enabled
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_sms_enabled', array(
            'type' => 'string',
            'default' => 'no',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Voice enabled
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_voice_enabled', array(
            'type' => 'string',
            'default' => 'no',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Fallback method enabled
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_fallback_enabled', array(
            'type' => 'string',
            'default' => 'no',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Priority method for mobile OTP
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_priority_method', array(
            'type' => 'string',
            'default' => 'whatsapp',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // OTP Length
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_length', array(
            'type' => 'integer',
            'default' => 6,
            'sanitize_callback' => 'absint'
        ));

        // OTP Expiry
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_expiry', array(
            'type' => 'integer',
            'default' => 300,
            'sanitize_callback' => array($this, 'sanitize_otp_expiry')
        ));

        // OTP Bypass for Testing
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_bypass_enabled', array(
            'type' => 'string',
            'default' => 'no',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Test Phone Numbers for Bypass
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_test_phones', array(
            'type' => 'string',
            'default' => '',
            'sanitize_callback' => 'sanitize_textarea_field'
        ));

        // Test Emails for Bypass
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_test_emails', array(
            'type' => 'string',
            'default' => '',
            'sanitize_callback' => 'sanitize_textarea_field'
        ));

        // Default Country Code
        register_setting('authyo_otp_auth_settings', 'authyo_otp_auth_default_country', array(
            'type' => 'string',
            'default' => '91',
            'sanitize_callback' => 'sanitize_text_field'
        ));

        // Set default values if they don't exist
        if (get_option('authyo_otp_auth_email_enabled') === false) {
            update_option('authyo_otp_auth_email_enabled', 'yes'); // Enable email by default
        }
        if (get_option('authyo_otp_auth_whatsapp_enabled') === false) {
            update_option('authyo_otp_auth_whatsapp_enabled', 'no');
        }
        if (get_option('authyo_otp_auth_sms_enabled') === false) {
            update_option('authyo_otp_auth_sms_enabled', 'no');
        }
        if (get_option('authyo_otp_auth_voice_enabled') === false) {
            update_option('authyo_otp_auth_voice_enabled', 'no');
        }
        if (get_option('authyo_otp_auth_fallback_enabled') === false) {
            update_option('authyo_otp_auth_fallback_enabled', 'yes');
        }

        // Set default OTP settings if they don't exist
        if (get_option('authyo_otp_auth_length') === false) {
            update_option('authyo_otp_auth_length', 6);
        }
        if (get_option('authyo_otp_auth_expiry') === false) {
            update_option('authyo_otp_auth_expiry', 300);
        }
        if (get_option('authyo_otp_auth_bypass_enabled') === false) {
            update_option('authyo_otp_auth_bypass_enabled', 'no');
        }
        if (get_option('authyo_otp_auth_test_phones') === false) {
            update_option('authyo_otp_auth_test_phones', '');
        }
        if (get_option('authyo_otp_auth_test_emails') === false) {
            update_option('authyo_otp_auth_test_emails', '');
        }
        if (get_option('authyo_otp_auth_default_country') === false) {
            update_option('authyo_otp_auth_default_country', '91');
        }
    }

    /**
     * Render checkbox field.
     */
    private function render_checkbox_field($args) {
        $option = get_option($args['name']);
        $checked = $option === 'yes' ? 'checked' : '';
        ?>
        <label>
            <input type="checkbox" 
                   name="<?php echo esc_attr($args['name']); ?>" 
                   value="yes" 
                   <?php echo esc_attr($checked); ?> />
            <?php echo esc_html($args['label']); ?>
        </label>
        <?php
    }
    
    /**
     * Render text field.
     */
    private function render_text_field($args) {
        $option = get_option($args['name']);
        $name = isset($option) ? $option : '';
        ?>
        <input type="text" 
               name="<?php echo esc_attr($args['name']); ?>" 
               value="<?php echo esc_attr($name); ?>" 
               class="regular-text" />
        <?php
    }

    /**
     * Render settings page.
     */
    public function render_settings_page() {
        if (!current_user_can('manage_options')) {
            wp_die(esc_html__('You do not have sufficient permissions to access this page.', 'authyo-otp-authentication-for-woocommerce'));
        }
        
        ?>
        <div class="wrap">
            <h1><?php echo esc_html(get_admin_page_title()); ?></h1>
            <form action="options.php" method="post">
                <?php
                settings_fields('authyo_otp_auth_settings');
                do_settings_sections('authyo_otp_auth_settings');
                ?>
                <table class="form-table">
                    <tr>
                        <th scope="row"><?php esc_html_e('Enable OTP on Login', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <?php $this->render_checkbox_field(array(
                                'name' => 'authyo_otp_auth_enable_login',
                                'label' => esc_html__('Enable OTP verification during login', 'authyo-otp-authentication-for-woocommerce')
                            )); ?>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Enable OTP on Registration', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <?php $this->render_checkbox_field(array(
                                'name' => 'authyo_otp_auth_enable_registration',
                                'label' => esc_html__('Enable OTP verification during registration', 'authyo-otp-authentication-for-woocommerce')
                            )); ?>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('OTP Configuration', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <fieldset>
                                <legend class="screen-reader-text"><?php esc_html_e('OTP Configuration', 'authyo-otp-authentication-for-woocommerce'); ?></legend>
                                <p>
                                    <label for="authyo_otp_auth_length"><?php esc_html_e('OTP Length:', 'authyo-otp-authentication-for-woocommerce'); ?></label>
                                    <input type="number" 
                                           id="authyo_otp_auth_length" 
                                           name="authyo_otp_auth_length" 
                                           value="<?php echo esc_attr(get_option('authyo_otp_auth_length', 6)); ?>" 
                                           min="4" 
                                           max="8" 
                                           class="small-text" />
                                    <span class="description"><?php esc_html_e('Number of digits in OTP (4-8)', 'authyo-otp-authentication-for-woocommerce'); ?></span>
                                </p>
                                <p>
                                    <label for="authyo_otp_auth_expiry"><?php esc_html_e('OTP Expiry Time:', 'authyo-otp-authentication-for-woocommerce'); ?></label>
                                    <input type="number" 
                                           id="authyo_otp_auth_expiry" 
                                           name="authyo_otp_auth_expiry" 
                                           value="<?php echo esc_attr(get_option('authyo_otp_auth_expiry', 300)); ?>" 
                                           min="10" 
                                           max="600" 
                                           class="small-text" />
                                    <span class="description"><?php esc_html_e('OTP validity in seconds (10-600)', 'authyo-otp-authentication-for-woocommerce'); ?></span>
                                </p>
                            </fieldset>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('OTP Delivery Methods', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <fieldset>
                                <legend class="screen-reader-text"><?php esc_html_e('OTP Delivery Methods', 'authyo-otp-authentication-for-woocommerce'); ?></legend>
                                <?php $this->render_checkbox_field(array(
                                    'name' => 'authyo_otp_auth_email_enabled',
                                    'label' => esc_html__('Send OTP via Email', 'authyo-otp-authentication-for-woocommerce')
                                )); ?>
                                <br>
                                <?php $this->render_checkbox_field(array(
                                    'name' => 'authyo_otp_auth_whatsapp_enabled',
                                    'label' => esc_html__('Send OTP via WhatsApp', 'authyo-otp-authentication-for-woocommerce')
                                )); ?>
                                <br>
                                <?php $this->render_checkbox_field(array(
                                    'name' => 'authyo_otp_auth_sms_enabled',
                                    'label' => esc_html__('Send OTP via SMS', 'authyo-otp-authentication-for-woocommerce')
                                )); ?>
                                <br>
                                <?php $this->render_checkbox_field(array(
                                    'name' => 'authyo_otp_auth_voice_enabled',
                                    'label' => esc_html__('Send OTP via Voice Call', 'authyo-otp-authentication-for-woocommerce')
                                )); ?>
                            </fieldset>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Priority Method', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <fieldset>
                                <p>
                                    <label for="authyo_otp_auth_priority_method"><?php esc_html_e('Select primary method for mobile OTP:', 'authyo-otp-authentication-for-woocommerce'); ?></label><br>
                                    <select id="authyo_otp_auth_priority_method" name="authyo_otp_auth_priority_method">
                                        <option value="whatsapp" <?php selected(get_option('authyo_otp_auth_priority_method', 'whatsapp'), 'whatsapp'); ?>><?php esc_html_e('WhatsApp', 'authyo-otp-authentication-for-woocommerce'); ?></option>
                                        <option value="sms" <?php selected(get_option('authyo_otp_auth_priority_method', 'whatsapp'), 'sms'); ?>><?php esc_html_e('SMS', 'authyo-otp-authentication-for-woocommerce'); ?></option>
                                        <option value="voice" <?php selected(get_option('authyo_otp_auth_priority_method', 'whatsapp'), 'voice'); ?>><?php esc_html_e('Voice Call', 'authyo-otp-authentication-for-woocommerce'); ?></option>
                                    </select>
                                </p>
                                <p class="description">
                                    <?php esc_html_e('This is the first method used to send OTP to mobile numbers.', 'authyo-otp-authentication-for-woocommerce'); ?><br>
                                    <strong><?php esc_html_e('Note:', 'authyo-otp-authentication-for-woocommerce'); ?></strong> <?php esc_html_e('The Authyo.io API may override your selection if the preferred method is not enabled or available in your Authyo account. Check your WordPress debug logs for method comparison warnings.', 'authyo-otp-authentication-for-woocommerce'); ?>
                                </p>
                            </fieldset>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Fallback Method', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <fieldset>
                                <legend class="screen-reader-text"><?php esc_html_e('Fallback Method', 'authyo-otp-authentication-for-woocommerce'); ?></legend>
                                <?php $this->render_checkbox_field(array(
                                    'name' => 'authyo_otp_auth_fallback_enabled',
                                    'label' => esc_html__('Enable fallback OTP delivery methods', 'authyo-otp-authentication-for-woocommerce')
                                )); ?>
                                <p class="description">
                                    <?php esc_html_e('Allow users to receive OTP via alternative delivery methods if they don\'t receive it on their primary method. Shows all available methods after timer completes.', 'authyo-otp-authentication-for-woocommerce'); ?>
                                </p>
                            </fieldset>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Testing Mode', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <fieldset>
                                <legend class="screen-reader-text"><?php esc_html_e('Testing Mode', 'authyo-otp-authentication-for-woocommerce'); ?></legend>
                                <?php $this->render_checkbox_field(array(
                                    'name' => 'authyo_otp_auth_bypass_enabled',
                                    'label' => esc_html__('Enable OTP bypass for testing', 'authyo-otp-authentication-for-woocommerce')
                                )); ?>
                                <p class="description">
                                    <?php esc_html_e('Skip OTP verification for specified test phone numbers and email addresses. Useful for development and testing.', 'authyo-otp-authentication-for-woocommerce'); ?>
                                </p>
                                <p>
                                    <label for="authyo_otp_auth_test_phones"><?php esc_html_e('Test Phone Numbers:', 'authyo-otp-authentication-for-woocommerce'); ?></label><br>
                                    <textarea id="authyo_otp_auth_test_phones" 
                                              name="authyo_otp_auth_test_phones" 
                                              rows="3" 
                                              cols="50" 
                                              class="large-text"><?php echo esc_textarea(get_option('authyo_otp_auth_test_phones', '')); ?></textarea>
                                    <br>
                                    <span class="description">
                                        <?php esc_html_e('Enter phone numbers (one per line) that should bypass OTP verification. Include country code (e.g., +1234567890).', 'authyo-otp-authentication-for-woocommerce'); ?>
                                    </span>
                                </p>
                                <p>
                                    <label for="authyo_otp_auth_test_emails"><?php esc_html_e('Test Email Addresses:', 'authyo-otp-authentication-for-woocommerce'); ?></label><br>
                                    <textarea id="authyo_otp_auth_test_emails" 
                                              name="authyo_otp_auth_test_emails" 
                                              rows="3" 
                                              cols="50" 
                                              class="large-text"><?php echo esc_textarea(get_option('authyo_otp_auth_test_emails', '')); ?></textarea>
                                    <br>
                                    <span class="description">
                                        <?php esc_html_e('Enter email addresses (one per line) that should bypass OTP verification (e.g., test@example.com).', 'authyo-otp-authentication-for-woocommerce'); ?>
                                    </span>
                                </p>
                                <p>
                                    <label for="authyo_otp_auth_default_country"><?php esc_html_e('Default Country Code:', 'authyo-otp-authentication-for-woocommerce'); ?></label><br>
                                    <input type="text" 
                                           id="authyo_otp_auth_default_country" 
                                           name="authyo_otp_auth_default_country" 
                                           value="<?php echo esc_attr(get_option('authyo_otp_auth_default_country', '91')); ?>" 
                                           class="regular-text" 
                                           placeholder="91" />
                                    <br>
                                    <span class="description">
                                        <?php esc_html_e('Default country code to use when phone number format cannot be detected (e.g., 91 for India, 1 for US/Canada).', 'authyo-otp-authentication-for-woocommerce'); ?>
                                    </span>
                                </p>
                            </fieldset>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Authyo App ID', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <?php $this->render_text_field(array(
                                'name' => 'authyo_otp_auth_app_id'
                            )); ?>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Authyo Client ID', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <?php $this->render_text_field(array(
                                'name' => 'authyo_otp_auth_client_id'
                            )); ?>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><?php esc_html_e('Authyo Client Secret', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <?php $this->render_text_field(array(
                                'name' => 'authyo_otp_auth_client_secret'
                            )); ?>
                        </td>
                    </tr>
                </table>
                
                <h2><?php esc_html_e('Country Codes Management', 'authyo-otp-authentication-for-woocommerce'); ?></h2>
                <table class="form-table">
                    <tr>
                        <th scope="row"><?php esc_html_e('Country Codes Cache', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        <td>
                            <p>
                                <?php esc_html_e('Country codes are automatically fetched from Authyo API and cached for 24 hours. Clear cache to force refresh.', 'authyo-otp-authentication-for-woocommerce'); ?>
                            </p>
                            <p>
                                <button type="button" 
                                        id="clear-country-codes-cache" 
                                        class="button button-secondary">
                                    <?php esc_html_e('Clear Country Codes Cache', 'authyo-otp-authentication-for-woocommerce'); ?>
                                </button>
                                <span id="cache-clear-message" style="margin-left: 10px;"></span>
                            </p>
                        </td>
                    </tr>
                </table>
                
                <?php submit_button(); ?>
            </form>
        </div>
        <?php
    }
    
    /**
     * AJAX handler to clear country codes cache
     */
    public function clear_country_codes_cache() {
        // Verify nonce
        if (!check_ajax_referer('authyo_otp_auth_admin_nonce', 'nonce', false)) {
            wp_send_json_error(array('message' => esc_html__('Security check failed.', 'authyo-otp-authentication-for-woocommerce')));
            return;
        }

        // Check permissions
        if (!current_user_can('manage_options')) {
            wp_send_json_error(array('message' => esc_html__('Insufficient permissions.', 'authyo-otp-authentication-for-woocommerce')));
            return;
        }

        // Clear both country caches
        // 1. SDK country codes cache (for validation)
        $sdk = new Authyo_OTP_Auth_SDK();
        $sdk->clear_country_codes_cache();
        
        // 2. Public country list cache (for frontend dropdown)
        delete_transient('authyo_country_list_cache');

        wp_send_json_success(array('message' => esc_html__('Country codes cache cleared successfully!', 'authyo-otp-authentication-for-woocommerce')));
    }

    /**
     * Render logs page.
     */
    public function render_logs_page() {
        if (!current_user_can('manage_options')) {
            wp_die(esc_html__('You do not have sufficient permissions to access this page.', 'authyo-otp-authentication-for-woocommerce'));
        }

        global $wpdb;
        $table_name = $wpdb->prefix . 'authyo_otp_auth_logs';

        // Check if table exists
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin needs to check custom table existence
        $table_exists = $wpdb->get_var($wpdb->prepare("SHOW TABLES LIKE %s", $table_name)) === $table_name;
        
        if (!$table_exists) {
            ?>
            <div class="wrap">
                <h1><?php esc_html_e('OTP Logs', 'authyo-otp-authentication-for-woocommerce'); ?></h1>
                <div class="notice notice-error">
                    <p><?php esc_html_e('Error: Logs table does not exist.', 'authyo-otp-authentication-for-woocommerce'); ?></p>
                </div>
            </div>
            <?php
            return;
        }
        
        // Get total count of logs
        // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Safe internal table name, plugin needs custom table access
        $total_logs = $wpdb->get_var("SELECT COUNT(*) FROM {$table_name}");
        
        // Get sample logs (for display/info, not critical path)
        // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Safe internal table name, plugin needs custom table access
        $sample_logs = $wpdb->get_results("SELECT * FROM {$table_name} ORDER BY created_at DESC LIMIT 5");
        
        // Handle bulk actions
        if (isset($_POST['action']) && sanitize_text_field(wp_unslash($_POST['action'])) === 'delete') {
            // Nonce and capability check are already good
            if (check_admin_referer('authyo_otp_auth_logs') && current_user_can('manage_options')) {
                if (isset($_POST['log_ids']) && is_array($_POST['log_ids'])) {
                    // Sanitize log_ids before use in deletion
                    $log_ids = array_map('intval', wp_unslash($_POST['log_ids']));
                    
                    // Remove any non-positive integer IDs
                    $log_ids = array_filter($log_ids, function($id) { return $id > 0; });

                    if (!empty($log_ids)) {
                        // Use $wpdb->delete with IN clause and prepare for safety
                        $format = implode(', ', array_fill(0, count($log_ids), '%d'));
                        $query = "DELETE FROM {$table_name} WHERE id IN ({$format})";
                        // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared,WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Table name is internal, ids are prepared, plugin needs custom table access
                        $deleted_count = $wpdb->query($wpdb->prepare($query, $log_ids));
                        
                        if ($deleted_count !== false) {
                            /* translators: %d: number of logs deleted */
                            echo '<div class="updated"><p>' . sprintf(esc_html__('Successfully deleted %d logs.', 'authyo-otp-authentication-for-woocommerce'), absint($deleted_count)) . '</p></div>';
                        } else {
                             echo '<div class="error"><p>' . esc_html__('Error deleting logs. Please try again.', 'authyo-otp-authentication-for-woocommerce') . '</p></div>';
                        }
                    } else {
                         echo '<div class="notice notice-warning"><p>' . esc_html__('No valid logs selected for deletion.', 'authyo-otp-authentication-for-woocommerce') . '</p></div>';
                    }
                } else {
                     echo '<div class="error"><p>' . esc_html__('No logs selected for deletion.', 'authyo-otp-authentication-for-woocommerce') . '</p></div>';
                }
            } else {
                 echo '<div class="error"><p>' . esc_html__('Security check failed or insufficient permissions.', 'authyo-otp-authentication-for-woocommerce') . '</p></div>';
            }
        }

        // Get logs with pagination
        $per_page = 20;
        // Ensure page number is a positive integer
        $current_page = isset($_GET['paged']) ? max(1, absint(wp_unslash($_GET['paged']))) : 1;
        $offset = ($current_page - 1) * $per_page;

        // Use $wpdb->get_results with prepare
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin needs custom table access
        $logs = $wpdb->get_results($wpdb->prepare(
            "SELECT * FROM `{$table_name}` ORDER BY created_at DESC LIMIT %d OFFSET %d", // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Safe internal table name
            $per_page,
            $offset
        ));

        // Use get_var for total logs count, no user input
        // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Safe internal table name, plugin needs custom table access
        $total_logs = $wpdb->get_var("SELECT COUNT(*) FROM {$table_name}");
        $total_pages = ceil($total_logs / $per_page);

        ?>
        <div class="wrap">
            <h1><?php esc_html_e('OTP Logs', 'authyo-otp-authentication-for-woocommerce'); ?></h1>

            <?php // Removed the conditional check here as it's handled above ?>

            <form method="post">
                <input type="hidden" name="action" value="delete" />
                <?php wp_nonce_field('authyo_otp_auth_logs'); ?>

                <div class="tablenav top">
                    <div class="alignleft actions">
                        <select name="action2">
                            <option value="-1"><?php esc_html_e('Bulk Actions', 'authyo-otp-authentication-for-woocommerce'); ?></option>
                            <option value="delete"><?php esc_html_e('Delete', 'authyo-otp-authentication-for-woocommerce'); ?></option>
                        </select>
                        <input type="submit" class="button action" value="<?php esc_html_e('Apply', 'authyo-otp-authentication-for-woocommerce'); ?>" />
                    </div>

                    <div class="tablenav-pages">
                        <?php
                        // translators: %s: number of items in the list
                        $item_text = _n(
                            '%s item',
                            '%s items',
                            absint($total_logs), // Ensure total_logs is treated as absolute integer
                            'authyo-otp-authentication-for-woocommerce'
                        );
                        /* translators: %s: number of items */
                        $item_text = sprintf($item_text, number_format_i18n($total_logs));
                        ?>
                        <span class="displaying-num"><?php echo esc_html($item_text); ?></span>

                        <span class="pagination-links">
                            <?php
                            echo wp_kses(
                                paginate_links(array(
                                    'base' => add_query_arg('paged', '%#%'),
                                    'format' => '',
                                    'prev_text' => esc_html__('&laquo;', 'authyo-otp-authentication-for-woocommerce'),
                                    'next_text' => esc_html__('&raquo;', 'authyo-otp-authentication-for-woocommerce'),
                                    'total' => $total_pages,
                                    'current' => $current_page
                                )),
                                array(
                                    'a' => array(
                                        'class' => array(),
                                        'href' => array(),
                                        'aria-current' => array()
                                    ),
                                    'span' => array(
                                        'class' => array(),
                                        'aria-current' => array()
                                    )
                                )
                            );
                            ?>
                        </span>
                    </div>
                </div>

                <table class="wp-list-table widefat fixed striped">
                    <thead>
                        <tr>
                            <td class="manage-column column-cb check-column">
                                <input type="checkbox" />
                            </td>
                            <th><?php esc_html_e('Email', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                            <th><?php esc_html_e('OTP', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                            <th><?php esc_html_e('Status', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                            <th><?php esc_html_e('IP Address', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                            <th><?php esc_html_e('Created', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                            <th><?php esc_html_e('User ID', 'authyo-otp-authentication-for-woocommerce'); ?></th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if ($logs): ?>
                        <?php foreach ($logs as $log): ?>
                            <tr>
                                <th scope="row" class="check-column">
                                    <input type="checkbox" name="log_ids[]" value="<?php echo esc_attr($log->id); ?>" />
                                </th>
                                <td><?php echo esc_html($log->email); ?></td>
                                <td><?php echo esc_html($log->otp); ?></td>
                                <td><?php echo esc_html($log->status); ?></td>
                                <td><?php echo esc_html($log->ip_address); ?></td>
                                <td><?php echo esc_html($log->created_at); ?></td>
                                <td><?php echo esc_html($log->user_id); ?></td>
                            </tr>
                        <?php endforeach; ?>
                        <?php else: ?>
                            <tr>
                                <td colspan="7"><?php esc_html_e('No logs found.', 'authyo-otp-authentication-for-woocommerce'); ?></td>
                            </tr>
                        <?php endif; ?>
                    </tbody>
                </table>
            </form>
        </div>
        <?php
    }

    public function render_shortcodes_page() {
        ?>
        <div class="wrap">
            <h1><?php echo esc_html(get_admin_page_title()); ?></h1>
            
            <div class="card">
                <h2><?php esc_html_e('Available Shortcodes', 'authyo-otp-authentication-for-woocommerce'); ?></h2>
                <p><?php esc_html_e('Copy and paste these shortcodes into your pages to display the authentication forms.', 'authyo-otp-authentication-for-woocommerce'); ?></p>
                
                <div class="shortcode-section">
                    <h3><?php esc_html_e('Login Form', 'authyo-otp-authentication-for-woocommerce'); ?></h3>
                    <p><?php esc_html_e('Display the login form with OTP functionality:', 'authyo-otp-authentication-for-woocommerce'); ?></p>
                    <code>[authyo_otp_login]</code>
                    <p class="description"><?php esc_html_e('Use this shortcode on your login page.', 'authyo-otp-authentication-for-woocommerce'); ?></p>
                    
                    <div class="shortcode-preview">
                        <h4><?php esc_html_e('Features:', 'authyo-otp-authentication-for-woocommerce'); ?></h4>
                        <ul>
                            <li><?php esc_html_e('Username/Email field', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Password field', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('OTP field (if enabled)', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Remember me checkbox', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Links to registration and forgot password', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                        </ul>
                    </div>
                </div>

                <div class="shortcode-section">
                    <h3><?php esc_html_e('Registration Form', 'authyo-otp-authentication-for-woocommerce'); ?></h3>
                    <p><?php esc_html_e('Display the registration form with OTP verification:', 'authyo-otp-authentication-for-woocommerce'); ?></p>
                    <code>[authyo_otp_register]</code>
                    <p class="description"><?php esc_html_e('Use this shortcode on your registration page.', 'authyo-otp-authentication-for-woocommerce'); ?></p>
                    
                    <div class="shortcode-preview">
                        <h4><?php esc_html_e('Features:', 'authyo-otp-authentication-for-woocommerce'); ?></h4>
                        <ul>
                            <li><?php esc_html_e('Username field', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Email field', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Phone number field', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Password field', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('OTP field (if enabled)', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                            <li><?php esc_html_e('Terms and conditions checkbox', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                        </ul>
                    </div>
                </div>

                <div class="shortcode-instructions">
                    <h3><?php esc_html_e('How to Use', 'authyo-otp-authentication-for-woocommerce'); ?></h3>
                    <ol>
                        <li><?php esc_html_e('Go to Pages → Add New in your WordPress dashboard', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                        <li><?php esc_html_e('Create separate pages for Login, Registration, and Password Reset', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                        <li><?php esc_html_e('Copy the respective shortcode and paste it into the content editor of each page', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                        <li><?php esc_html_e('Publish the pages', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                        <li><?php esc_html_e('Go to WC OTP Auth → Settings to enable/disable OTP verification for login and registration', 'authyo-otp-authentication-for-woocommerce'); ?></li>
                    </ol>
                </div>
            </div>
        </div>
        <?php
    }

    public function enqueue_admin_scripts($hook) {
        // Only load on plugin pages
        if (strpos($hook, 'authyo-otp-authentication-for-woocommerce') === false) {
            return;
        }

        // Enqueue admin styles
        wp_enqueue_style(
            'authyo-otp-authentication-for-woocommerce-admin',
            plugin_dir_url(__FILE__) . '../assets/css/admin.css',
            array(),
            $this->version
        );

        wp_enqueue_style(
            'authyo-otp-authentication-for-woocommerce-dashboard',
            plugin_dir_url(__FILE__) . '../assets/css/admin-dashboard.css',
            array(),
            $this->version
        );

        // Enqueue admin scripts
        wp_enqueue_script(
            'authyo-otp-authentication-for-woocommerce-admin',
            plugin_dir_url(__FILE__) . '../assets/js/admin.js',
            array('jquery'),
            $this->version,
            true
        );

        // Localize script with sanitized data
        wp_localize_script('authyo-otp-authentication-for-woocommerce-admin', 'authyoOtpAuthAdmin', array(
            'ajaxurl' => esc_url(admin_url('admin-ajax.php')),
            'nonce' => wp_create_nonce('authyo_otp_auth_admin_nonce'),
            'messages' => array(
                'confirm_delete' => esc_html__('Are you sure you want to delete the selected logs?', 'authyo-otp-authentication-for-woocommerce'),
                'delete_success' => esc_html__('Selected logs deleted successfully.', 'authyo-otp-authentication-for-woocommerce'),
                'delete_error' => esc_html__('Error deleting logs. Please try again.', 'authyo-otp-authentication-for-woocommerce')
            )
        ));
    }

    public function check_logs_table() {
        global $wpdb;
        $table_name = $wpdb->prefix . 'authyo_otp_auth_logs';
        
        // Check if table exists using prepare
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin needs to check custom table existence
        $table_exists = $wpdb->get_var($wpdb->prepare("SHOW TABLES LIKE %s", $table_name)) === $table_name;
        
        if (!$table_exists) {
            return false;
        }
        
        // Get total count of logs (no user input)
        // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Safe internal table name, plugin needs custom table access
        $total_count = $wpdb->get_var("SELECT COUNT(*) FROM `{$table_name}`");
        
        // Get sample logs (no user input)
        // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Safe internal table name, plugin needs custom table access
        $sample_logs = $wpdb->get_results("SELECT * FROM `{$table_name}` ORDER BY created_at DESC LIMIT 5");
        
        return array(
            'table_exists' => $table_exists,
            'total_count' => $total_count,
            'sample_logs' => $sample_logs
        );
    }

    public function handle_bulk_delete() {
        // Nonce and capability checks are handled in render_logs_page before calling delete action
        // This method is not currently hooked up to handle bulk delete, the logic is in render_logs_page
        // If this method were to be used directly, it would need nonce/capability checks and input sanitization/validation.
        // The existing implementation in render_logs_page is safer.
        
        // Keeping this method here but noting it's not the active bulk delete handler.
        // If it were, it would need significant changes to be secure.

        // For demonstration purposes, if this were the handler:
        /*
        if (!isset($_POST['_wpnonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_wpnonce'])), 'authyo_otp_auth_logs')) { // Use the correct nonce name
             // Security check failed
             wp_die(esc_html__('Security check failed.', 'authyo-otp-authentication-for-woocommerce'));
         }

         if (!current_user_can('manage_options')) {
             wp_die(esc_html__('You do not have sufficient permissions.', 'authyo-otp-authentication-for-woocommerce'));
         }

         if (isset($_POST['log_ids']) && is_array($_POST['log_ids'])) {
             $log_ids = array_map('intval', wp_unslash($_POST['log_ids'])); // Sanitize
             $log_ids = array_filter($log_ids, function($id) { return $id > 0; }); // Validate

             if (!empty($log_ids)) {
                 global $wpdb;
                 $table_name = $wpdb->prefix . 'authyo_otp_auth_logs';
                 $format = implode(', ', array_fill(0, count($log_ids), '%d'));
                 $query = "DELETE FROM {$table_name} WHERE id IN ({$format})";
                 $wpdb->query($wpdb->prepare($query, $log_ids)); // Use prepare
             }
         }
         // Redirect back to logs page with a success/error message
         $redirect_url = add_query_arg(array('page' => 'authyo-otp-authentication-for-woocommerce-logs', 'deleted' => count($log_ids)), admin_url('admin.php'));
         wp_safe_redirect($redirect_url);
         exit;
        */
    }

    public function get_logs($per_page = 20, $page_number = 1) {
        global $wpdb;
        $table_name = $wpdb->prefix . 'authyo_otp_auth_logs';
        
        // Ensure page number and per page are positive integers
        $per_page = absint($per_page);
        $page_number = absint($page_number);
        
        if ($per_page === 0) { // Avoid division by zero
             $per_page = 20;
        }

        $offset = ($page_number - 1) * $per_page;

        // Use $wpdb->get_results with prepare
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin needs custom table access
        $logs = $wpdb->get_results(
            $wpdb->prepare(
                "SELECT * FROM `{$table_name}` ORDER BY created_at DESC LIMIT %d OFFSET %d", // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Safe internal table name
                $per_page,
                $offset
            ),
            ARRAY_A
        );
        
        return $logs;
    }

    /**
     * Add Settings link on Plugins list page
     *
     * @param array $links Existing links.
     * @return array Modified links.
     */
    public function add_action_links( $links ) {
        $settings_url = admin_url( 'admin.php?page=authyo-otp-authentication-for-woocommerce' );
        $links[]      = '<a href="' . esc_url( $settings_url ) . '">' . esc_html__( 'Settings', 'authyo-otp-authentication-for-woocommerce' ) . '</a>';
        return $links;
    }

    /**
     * Sanitize OTP expiry value to ensure it's between 10 and 600 seconds
     *
     * @param mixed $value The value to sanitize.
     * @return int Sanitized value between 10 and 600.
     */
    public function sanitize_otp_expiry( $value ) {
        $value = absint( $value );
        
        // Ensure minimum of 10 seconds
        if ( $value < 10 ) {
            $value = 10;
        }
        
        // Ensure maximum of 600 seconds (10 minutes)
        if ( $value > 600 ) {
            $value = 600;
        }
        
        return $value;
    }
} 