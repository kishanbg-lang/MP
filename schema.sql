CREATE DATABASE IF NOT EXISTS idea_db;
USE idea_db;

CREATE TABLE Participants (
  participant_id INT AUTO_INCREMENT PRIMARY KEY,
  name    VARCHAR(100) NOT NULL,
  email   VARCHAR(100) NOT NULL UNIQUE,
  phone   VARCHAR(15)  NOT NULL,
  college VARCHAR(150) NOT NULL
);

CREATE TABLE Categories (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE Ideas (
  idea_id        INT AUTO_INCREMENT PRIMARY KEY,
  participant_id INT NOT NULL,
  category_id    INT NOT NULL,
  title          VARCHAR(150) NOT NULL,
  description    TEXT NOT NULL,
  submitted_on   DATETIME DEFAULT CURRENT_TIMESTAMP,
  status         VARCHAR(20) DEFAULT 'Pending',
  FOREIGN KEY (participant_id) REFERENCES Participants(participant_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id)    REFERENCES Categories(category_id)
);

CREATE TABLE Submission_Log (
  log_id    INT AUTO_INCREMENT PRIMARY KEY,
  idea_id   INT,
  logged_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  message   VARCHAR(200)
);

INSERT INTO Categories (category_name) VALUES
('Tech'), ('Health'), ('Education'), ('Environment'), ('Finance'), ('Other');

CREATE VIEW IdeaDetails AS
SELECT i.idea_id, p.name, p.email, p.college,
       c.category_name, i.title, i.description, i.submitted_on, i.status
FROM Ideas i
JOIN Participants p ON i.participant_id = p.participant_id
JOIN Categories  c ON i.category_id    = c.category_id;

DELIMITER //
CREATE TRIGGER after_idea_insert
AFTER INSERT ON Ideas
FOR EACH ROW
BEGIN
  INSERT INTO Submission_Log (idea_id, message)
  VALUES (NEW.idea_id, CONCAT('New idea submitted: ', NEW.title));
END//
DELIMITER ;

