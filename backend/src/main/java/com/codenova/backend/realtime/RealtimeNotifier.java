package com.codenova.backend.realtime;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/** Pushes status events to one user. A delivery problem never affects the work that produced the event. */
@Slf4j
@Component
@RequiredArgsConstructor
public class RealtimeNotifier {

	private final SimpMessagingTemplate messagingTemplate;

	public void notifyUser(String userId, StatusEvent event) {
		if (userId == null) {
			return;
		}
		try {
			messagingTemplate.convertAndSendToUser(userId, "/queue/updates", event);
		}
		catch (Exception e) {
			log.warn("Could not send status event {} {}: {}", event.resourceType(), event.id(), e.toString());
		}
	}
}
