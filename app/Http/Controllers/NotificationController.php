<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class NotificationController extends Controller
{
    /**
     * Получить список уведомлений текущего пользователя
     */
    public function index(Request $request)
    {
        $userId = $this->resolveUserId($request);

        if (!$userId) {
            return response()->json([
                'success'       => true,
                'notifications' => [],
                'unread'        => 0,
                'total'         => 0,
            ]);
        }

        $notifications = Notification::where('user_id', $userId)
            ->latest('notification_id')
            ->limit(50)
            ->get();

        $unreadCount = Notification::where('user_id', $userId)
            ->where('is_read', false)
            ->count();

        $formatted = $notifications->map(fn ($n) => $n->toFrontendArray());

        return response()->json([
            'success'       => true,
            'user_id'       => $userId,
            'notifications' => $formatted,
            'unread'        => $unreadCount,
            'total'         => $formatted->count(),
        ]);
    }

    /**
     * Пометить уведомление как прочитанное
     */
    public function markRead(Request $request, $id)
    {
        $userId = $this->resolveUserId($request);

        $query = Notification::where('notification_id', (int) $id);
        if ($userId) {
            $query->where('user_id', $userId);
        }

        $notif = $query->first();
        if ($notif) {
            $notif->is_read = true;
            $notif->save();
        }

        return response()->json(['success' => true]);
    }

    /**
     * Пометить все уведомления пользователя как прочитанные
     */
    public function markAllRead(Request $request)
    {
        $userId = $this->resolveUserId($request);

        if ($userId) {
            Notification::where('user_id', $userId)
                ->where('is_read', false)
                ->update(['is_read' => true]);
        }

        return response()->json(['success' => true]);
    }

    /**
     * Очистить историю уведомлений пользователя
     */
    public function clear(Request $request)
    {
        $userId = $this->resolveUserId($request);

        if ($userId) {
            Notification::where('user_id', $userId)->delete();
        }

        return response()->json(['success' => true]);
    }

    /**
     * Создать уведомление для пользователя
     */
    public function store(Request $request)
    {
        $userId = (int) ($request->input('user_id') ?? $this->resolveUserId($request));

        if (!$userId) {
            return response()->json([
                'success' => false,
                'message' => 'Не указан получатель уведомления',
            ], 422);
        }

        $notif = self::send(
            $userId,
            $request->input('type', 'system'),
            $request->input('title', 'Уведомление'),
            $request->input('body', ''),
            $request->input('link'),
            $request->input('thread_id') ?? $request->input('threadId'),
            $request->input('listing_id') ?? $request->input('listingId')
        );

        return response()->json([
            'success'      => true,
            'notification' => $notif ? $notif->toFrontendArray() : null,
        ], 201);
    }

    /**
     * Утилитный метод для отправки уведомления из любого места приложения
     */
    public static function send(
        int $userId,
        string $type,
        string $title,
        string $body,
        ?string $link = null,
        ?string $threadId = null,
        $listingId = null
    ): ?Notification {
        try {
            return Notification::create([
                'user_id'    => $userId,
                'type'       => $type,
                'title'      => $title,
                'body'      => $body,
                'link'       => $link,
                'thread_id'  => $threadId,
                'listing_id' => $listingId ? (int) $listingId : null,
                'is_read'    => false,
                'created_at' => now(),
            ]);
        } catch (\Throwable $e) {
            \Log::warning('Не удалось создать уведомление: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Определение текущего ID пользователя
     */
    private function resolveUserId(Request $request): ?int
    {
        $id = Auth::id() ?? session('user_id');

        if (!$id && $request->user()) {
            $id = $request->user()->user_id;
        }

        if (!$id && $request->filled('user_id')) {
            $id = (int) $request->input('user_id');
        }

        return $id ? (int) $id : null;
    }
}
