<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
});

/**
 * Regression guard (green from the start, by design).
 *
 * The test environment in apps/api/phpunit.xml forces SESSION_DRIVER=array and
 * defines no SESSION_DOMAIN, so the session domain is already null here. This
 * case therefore does not prove the fix; it protects the host-only cookie
 * contract against a future reintroduction of a pinned local session domain.
 */
it('issues a host-only session cookie without a Domain attribute on successful login', function () {
    User::factory()->create([
        'email' => 'test@example.com',
        'password' => 'password123',
    ]);

    $response = $this->postJson('/api/v1/auth/login', [
        'email' => 'test@example.com',
        'password' => 'password123',
    ]);

    $response->assertOk();

    // Resolve the real cookie name from the configuration (it derives from
    // APP_NAME) instead of hardcoding it.
    $sessionCookieName = config('session.cookie');
    $sessionCookieHeader = collect($response->headers->all('set-cookie'))
        ->first(fn (string $header): bool => str_starts_with($header, $sessionCookieName.'='));

    expect($sessionCookieHeader)->not->toBeNull();
    expect($sessionCookieHeader)->not->toMatch('/(?:^|;\s*)domain\s*=/i');
    expect(config('session.domain'))->toBeNull();
});
