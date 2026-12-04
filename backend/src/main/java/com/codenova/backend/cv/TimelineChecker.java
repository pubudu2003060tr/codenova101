package com.codenova.backend.cv;

import com.codenova.backend.cv.CandidateProfile.Experience;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Finds employment gaps, overlapping roles and impossible dates. The model only reads the dates from the CV; all date
 * logic is done here, so the result is consistent.
 */
@Component
public class TimelineChecker {

	private static final int MIN_GAP_MONTHS = 6;
	private static final int MIN_OVERLAP_MONTHS = 3;
	private static final int MAX_FLAGS = 10;
	private static final Pattern DATE = Pattern.compile("^(\\d{4})(?:-(\\d{1,2}))?$");

	public List<TimelineFlag> check(List<Experience> roles, YearMonth now) {
		List<TimelineFlag> flags = new ArrayList<>();
		List<Period> periods = new ArrayList<>();
		for (Experience role : roles == null ? List.<Experience>of() : roles) {
			YearMonth start = parse(role.startDate(), false);
			boolean current = Boolean.TRUE.equals(role.current());
			YearMonth end = current ? now : parse(role.endDate(), true);
			if (start == null || end == null) {
				continue;
			}
			String label = label(role);
			if (start.isAfter(now.plusMonths(1))) {
				flags.add(new TimelineFlag("INVALID_DATES", label + " starts in the future (" + start + ").",
						start.toString(), null));
				continue;
			}
			if (end.isBefore(start)) {
				flags.add(new TimelineFlag("INVALID_DATES", label + " ends (" + end + ") before it starts (" + start + ").",
						start.toString(), end.toString()));
				continue;
			}
			periods.add(new Period(label, start, end));
		}

		periods.sort(Comparator.comparing(Period::start));
		for (int i = 0; i < periods.size(); i++) {
			for (int j = i + 1; j < periods.size(); j++) {
				Period a = periods.get(i);
				Period b = periods.get(j);
				YearMonth overlapEnd = a.end().isBefore(b.end()) ? a.end() : b.end();
				long overlap = b.start().until(overlapEnd, ChronoUnit.MONTHS);
				if (overlap >= MIN_OVERLAP_MONTHS) {
					flags.add(new TimelineFlag("OVERLAPPING_ROLES",
							a.label() + " and " + b.label() + " overlap by " + overlap + " months.",
							b.start().toString(), overlapEnd.toString()));
				}
			}
		}

		YearMonth coveredUntil = null;
		Period last = null;
		for (Period period : periods) {
			if (coveredUntil != null) {
				long gap = coveredUntil.until(period.start(), ChronoUnit.MONTHS) - 1;
				if (gap >= MIN_GAP_MONTHS) {
					flags.add(new TimelineFlag("EMPLOYMENT_GAP",
							gap + "-month gap between " + last.label() + " and " + period.label() + ".",
							coveredUntil.toString(), period.start().toString()));
				}
			}
			if (coveredUntil == null || period.end().isAfter(coveredUntil)) {
				coveredUntil = period.end();
				last = period;
			}
		}
		return flags.size() > MAX_FLAGS ? flags.subList(0, MAX_FLAGS) : flags;
	}

	/** Reads YYYY-MM or YYYY. A year alone means January for a start date and December for an end date. */
	public static YearMonth parse(String value, boolean isEnd) {
		if (value == null) {
			return null;
		}
		Matcher m = DATE.matcher(value.strip());
		if (!m.matches()) {
			return null;
		}
		int year = Integer.parseInt(m.group(1));
		int month = m.group(2) == null ? (isEnd ? 12 : 1) : Integer.parseInt(m.group(2));
		if (year < 1950 || year > 2100 || month < 1 || month > 12) {
			return null;
		}
		return YearMonth.of(year, month);
	}

	private static String label(Experience role) {
		String title = role.title() == null ? "A role" : role.title();
		return role.company() == null ? title : title + " at " + role.company();
	}

	private record Period(String label, YearMonth start, YearMonth end) {
	}
}
