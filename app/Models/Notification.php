<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    protected $table = 'notifications';
    protected $primaryKey = 'notification_id';

    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'type',
        'title',
        'body',
        'link',
        'thread_id',
        'listing_id',
        'is_read',
        'created_at',
    ];

    protected $casts = [
        'is_read' => 'boolean',
        'created_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
    }

    public function toFrontendArray(): array
    {
        return [
            'id'        => (string) $this->notification_id,
            'type'      => $this->type ?: 'system',
            'title'     => $this->title,
            'body'      => $this->body,
            'createdAt' => $this->created_at ? strtotime($this->created_at) * 1000 : time() * 1000,
            'read'      => (bool) $this->is_read,
            'link'      => $this->link,
            'threadId'  => $this->thread_id,
            'listingId' => $this->listing_id ? (int) $this->listing_id : null,
        ];
    }
}
