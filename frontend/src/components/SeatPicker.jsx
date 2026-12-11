import React from "react";

export default function SeatPicker({
  totalSeats = 30,
  bookedSeats = [], // array of string seat numbers e.g. ['A-01', 'A-02']
  selectedSeats = [], // array of string seat numbers or single string
  onToggleSeat,
  onClearSelection,
  currentSeat = "", // for editing an existing booking
  multiple = true, // allow multiple seat selection
  ticketPrice = null,
}) {
  // Normalize selectedSeats to an array of uppercase trimmed strings
  const normalizedSelected = Array.isArray(selectedSeats)
    ? selectedSeats.map((s) => String(s).toUpperCase().trim())
    : selectedSeats
    ? [String(selectedSeats).toUpperCase().trim()]
    : [];

  const normalizedBooked = bookedSeats.map((s) => String(s).toUpperCase().trim());
  const normalizedCurrent = currentSeat ? String(currentSeat).toUpperCase().trim() : "";

  // Generate seats layout (Rows A, B, C, etc. with 6 seats per row)
  const seatsPerRow = 6;
  const numRows = Math.ceil(totalSeats / seatsPerRow);
  const rowLetters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const allSeats = [];
  let seatCount = 0;

  for (let r = 0; r < numRows; r++) {
    const rowLetter = rowLetters[r] || `R${r + 1}`;
    const rowSeats = [];

    for (let c = 1; c <= seatsPerRow; c++) {
      seatCount++;
      if (seatCount > totalSeats) break;
      const seatNumStr = c < 10 ? `0${c}` : `${c}`;
      const seatId = `${rowLetter}-${seatNumStr}`;
      rowSeats.push(seatId);
    }
    allSeats.push({ rowLetter, seats: rowSeats });
  }

  // Metrics
  const bookedCount = normalizedBooked.filter((s) => s !== normalizedCurrent).length;
  const availableCount = Math.max(0, totalSeats - bookedCount);
  const selectedCount = normalizedSelected.length;
  const totalPrice = ticketPrice ? selectedCount * Number(ticketPrice) : 0;

  const handleSeatClick = (seatId) => {
    onToggleSeat?.(seatId);
  };

  return (
    <div className="seat-picker-container">
      {/* Top Stat Metrics & Badges */}
      <div className="seat-metrics-bar">
        <div className="seat-metric-item">
          <span className="seat-metric-dot dot-total"></span>
          <span>Total: <strong>{totalSeats}</strong></span>
        </div>
        <div className="seat-metric-item">
          <span className="seat-metric-dot dot-available"></span>
          <span>Available: <strong className="text-success">{availableCount}</strong></span>
        </div>
        <div className="seat-metric-item">
          <span className="seat-metric-dot dot-booked"></span>
          <span>Booked: <strong className="text-danger">{bookedCount}</strong></span>
        </div>
        {multiple && selectedCount > 0 && (
          <div className="seat-metric-item">
            <span className="seat-metric-dot dot-selected"></span>
            <span>Selected: <strong className="text-primary">{selectedCount}</strong></span>
          </div>
        )}
      </div>

      {/* Screen / Stage Visual Indicator */}
      <div className="stage-indicator">
        <div className="stage-curve"></div>
        <span className="stage-text">🎭 STAGE / SCREEN FRONT</span>
      </div>

      {/* Interactive Seat Map Grid */}
      <div className="seat-grid-wrapper">
        <div className="seat-grid">
          {allSeats.map(({ rowLetter, seats }) => (
            <div key={rowLetter} className="seat-row">
              <span className="row-label">{rowLetter}</span>
              <div className="seat-row-items">
                {seats.map((seatId) => {
                  const isBooked = normalizedBooked.includes(seatId) && seatId !== normalizedCurrent;
                  const isCurrent = seatId === normalizedCurrent;
                  const isSelected = normalizedSelected.includes(seatId);

                  let seatClass = "seat-btn seat-available";
                  let title = `Seat ${seatId} — Available`;

                  if (isBooked) {
                    seatClass = "seat-btn seat-booked";
                    title = `Seat ${seatId} — Already Booked`;
                  } else if (isSelected) {
                    seatClass = "seat-btn seat-selected";
                    title = `Seat ${seatId} — Selected (Click to deselect)`;
                  } else if (isCurrent) {
                    seatClass = "seat-btn seat-current";
                    title = `Seat ${seatId} — Your Current Seat`;
                  }

                  return (
                    <button
                      key={seatId}
                      type="button"
                      disabled={isBooked}
                      className={seatClass}
                      onClick={() => !isBooked && handleSeatClick(seatId)}
                      title={title}
                      aria-label={title}
                    >
                      <span className="seat-id-text">{seatId}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Seat Legend */}
      <div className="seat-legend">
        <div className="legend-item">
          <span className="legend-sample sample-available"></span>
          <span>Available</span>
        </div>
        <div className="legend-item">
          <span className="legend-sample sample-selected"></span>
          <span>Selected</span>
        </div>
        <div className="legend-item">
          <span className="legend-sample sample-booked"></span>
          <span>Booked / Taken</span>
        </div>
        {currentSeat && (
          <div className="legend-item">
            <span className="legend-sample sample-current"></span>
            <span>Current Seat</span>
          </div>
        )}
      </div>

      {/* Selected Seats Banner with Multi-Seat Tags */}
      <div className="selected-seats-panel">
        {selectedCount > 0 ? (
          <div>
            <div className="selected-seats-header">
              <span className="selected-seats-title">
                Selected Seats ({selectedCount}):
              </span>
              {selectedCount > 1 && onClearSelection && (
                <button
                  type="button"
                  className="clear-selection-btn"
                  onClick={onClearSelection}
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="selected-seats-tags">
              {normalizedSelected.map((seat) => (
                <span key={seat} className="selected-seat-tag">
                  <strong>{seat}</strong>
                  <button
                    type="button"
                    className="tag-remove-btn"
                    onClick={() => handleSeatClick(seat)}
                    title={`Remove ${seat}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>

            {ticketPrice && (
              <div className="multi-seat-pricing-summary">
                <span className="pricing-formula">
                  {selectedCount} ticket{selectedCount > 1 ? "s" : ""} × LKR {Number(ticketPrice).toFixed(2)}
                </span>
                <span className="pricing-total">
                  Total: <strong>LKR {totalPrice.toFixed(2)}</strong>
                </span>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
