<?php
if (!defined('ABSPATH')) {
    exit;
}

class Authyo_OTP_Auth_Deactivator {
    public static function deactivate() {
        // Clear any scheduled hooks
        wp_clear_scheduled_hook('authyo_otp_auth_cleanup_logs');
        
        // Clear any transients
        delete_transient('authyo_otp_auth_doing_upgrade');
        
        // Don't delete settings or logs on deactivation
        // They will be removed only on uninstall
    }
} 