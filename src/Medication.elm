module Medication exposing (Model, Msg, boot, note, sync, update, view)

import Browser.Dom as Dom
import Dict exposing (Dict)
import Html exposing (Html, button, div, form, h2, h3, input, label, li, p, section, span, text, ul)
import Task
import Html.Attributes exposing (attribute, class, disabled, for, id, maxlength, type_, value)
import Html.Events exposing (onClick, onInput, onSubmit, preventDefaultOn)
import Intent
import Json.Decode as Decode
import Json.Encode as Encode
import World exposing (MedDay, MedEntry, SavedMed)


type alias Model =
    { editing : Bool
    , name : String
    , dose : String
    , status : String
    , visible : Bool
    , open : Maybe String
    , doseDraft : String
    , noteDraft : String
    , showAll : Bool
    , nameDrafts : Dict String String
    , doseDrafts : Dict String String
    }


type Msg
    = ToggleEdit
    | SetName String
    | SetDose String
    | Add
    | Rename String String
    | SaveDose String String
    | RemoveSaved String
    | Log String
    | OpenNote MedEntry
    | CloseNote
    | DraftDose String
    | DraftNote String
    | Commit String String
    | RemoveEntry String String String
    | ShowEarlier
    | Ignore
    | DraftName String String
    | DraftSavedDose String String


boot : World.Meds -> Model
boot meds =
    { editing = List.isEmpty meds.saved
    , name = ""
    , dose = ""
    , status = ""
    , visible = False
    , open = Nothing
    , doseDraft = ""
    , noteDraft = ""
    , showAll = False
    , nameDrafts = Dict.empty
    , doseDrafts = Dict.empty
    }


note : String -> Bool -> Bool -> Model -> Model
note status visible clear model =
    { model
        | status = status
        , visible = visible
        , name =
            if clear then
                ""

            else
                model.name
        , dose =
            if clear then
                ""

            else
                model.dose
    }


sync : List SavedMed -> Model -> Model
sync saved model =
    if List.isEmpty saved then
        { model | editing = True }

    else
        model


update : Msg -> Model -> ( Model, Cmd Msg, Maybe Encode.Value )
update msg model =
    case msg of
        ToggleEdit ->
            ( { model | editing = not model.editing }, Cmd.none, Nothing )

        SetName value ->
            ( { model | name = String.left 60 value }, Cmd.none, Nothing )

        SetDose value ->
            ( { model | dose = String.left 40 value }, Cmd.none, Nothing )

        Add ->
            ( model, Cmd.none, Just (Intent.tag "medAdd" [ ( "name", Encode.string model.name ), ( "dose", Encode.string model.dose ) ]) )

        Rename id next ->
            ( { model | nameDrafts = Dict.remove id model.nameDrafts }, Cmd.none, Just (Intent.tag "medRename" [ ( "id", Encode.string id ), ( "name", Encode.string next ) ]) )

        SaveDose id next ->
            ( { model | doseDrafts = Dict.remove id model.doseDrafts }, Cmd.none, Just (Intent.tag "medDose" [ ( "id", Encode.string id ), ( "dose", Encode.string next ) ]) )

        RemoveSaved id ->
            ( model, Cmd.none, Just (Intent.tag "medRemove" [ ( "id", Encode.string id ) ]) )

        Log id ->
            ( model, Cmd.none, Just (Intent.tag "medLog" [ ( "id", Encode.string id ) ]) )

        OpenNote entry ->
            ( { model | open = Just entry.id, doseDraft = entry.dose, noteDraft = entry.note }
            , Task.attempt (\_ -> Ignore) (Dom.focus ("med-dose-" ++ entry.id))
            , Nothing
            )

        CloseNote ->
            ( { model | open = Nothing }, Cmd.none, Nothing )

        DraftDose value ->
            ( { model | doseDraft = String.left 40 value }, Cmd.none, Nothing )

        DraftNote value ->
            ( { model | noteDraft = String.left 140 value }, Cmd.none, Nothing )

        Commit date id ->
            ( { model | open = Nothing }
            , Cmd.none
            , Just
                (Intent.tag "medEntry"
                    [ ( "date", Encode.string date )
                    , ( "id", Encode.string id )
                    , ( "dose", Encode.string model.doseDraft )
                    , ( "note", Encode.string model.noteDraft )
                    ]
                )
            )

        RemoveEntry date id name ->
            ( model, Cmd.none, Just (Intent.tag "medDrop" [ ( "date", Encode.string date ), ( "id", Encode.string id ), ( "name", Encode.string name ) ]) )

        ShowEarlier ->
            ( { model | showAll = True }, Cmd.none, Nothing )

        Ignore ->
            ( model, Cmd.none, Nothing )

        DraftName id next ->
            ( { model | nameDrafts = Dict.insert id (String.left 60 next) model.nameDrafts }, Cmd.none, Nothing )

        DraftSavedDose id next ->
            ( { model | doseDrafts = Dict.insert id (String.left 40 next) model.doseDrafts }, Cmd.none, Nothing )


view : World.Meds -> Model -> Html Msg
view meds model =
    let
        todayEntries =
            meds.days |> List.filter (\day -> day.date == meds.today) |> List.head |> Maybe.map .entries |> Maybe.withDefault []

        earlier =
            List.filter (\day -> day.date /= meds.today) meds.days

        visibleEarlier =
            if model.showAll then
                earlier

            else
                List.take 7 earlier
    in
    section [ class "page med-page", attribute "aria-labelledby" "medication-heading", attribute "data-testid" "medication-tab" ]
        [ div []
            [ h2 [ id "medication-heading" ] [ text "Medication" ]
            , p [ class "quiet" ] [ text "Tap a name when you take it." ]
            , p [ class "quiet" ] [ text "Nothing is scheduled, and it stays on this device." ]
            , p
                [ attribute "role" "status"
                , attribute "aria-live" "polite"
                , class
                    (if model.visible then
                        "quiet"

                     else
                        "visually-hidden"
                    )
                ]
                [ text model.status ]
            ]
        , if List.isEmpty meds.saved then
            text ""

          else
            button
                [ type_ "button"
                , class "btn btn-ghost"
                , attribute "aria-expanded"
                    (if model.editing then
                        "true"

                     else
                        "false"
                    )
                , attribute "aria-controls" "saved-medications"
                , onClick ToggleEdit
                ]
                [ text
                    (if model.editing then
                        "Done editing"

                     else
                        "Edit medications"
                    )
                ]
        , if model.editing || List.isEmpty meds.saved then
            savedEditor model meds.saved

          else
            text ""
        , if List.isEmpty meds.saved then
            text ""

          else
            div [ class "row", attribute "role" "group", attribute "aria-label" "Your medications" ]
                (List.map logButton meds.saved)
        , if not (List.isEmpty meds.saved) || List.any (\day -> day.date == meds.today) meds.days then
            dayGroup "medication-today" "Today" meds.today todayEntries (Just "Nothing logged yet today.") (Just "medication-today") model

          else
            text ""
        , div [ class "stack" ] (List.map (\day -> dayGroup ("medication-day-" ++ day.date) day.heading day.date day.entries Nothing Nothing model) visibleEarlier)
        , if List.length earlier > 7 && not model.showAll then
            button [ type_ "button", class "btn btn-ghost", onClick ShowEarlier ] [ text "Show earlier days" ]

          else
            text ""
        ]


savedEditor : Model -> List SavedMed -> Html Msg
savedEditor model items =
    div [ id "saved-medications", attribute "data-testid" "saved-medications", class "stack narrow" ]
        [ if List.isEmpty items then
            text ""

          else
            ul [ class "plain-list stack" ] (List.map (savedRow model) items)
        , form [ class "stack", onSubmit Add, attribute "autocomplete" "off" ]
            [ label [ class "lbl" ] [ text "Name", input [ value model.name, attribute "data-testid" "medication-name", maxlength 60, onInput SetName ] [] ]
            , label [ class "lbl" ] [ text "Usual dose", input [ value model.dose, attribute "data-testid" "medication-dose", maxlength 40, onInput SetDose ] [] ]
            , button [ type_ "submit", class "btn", disabled (String.trim model.name == "") ] [ text "Save medication" ]
            ]
        ]


savedRow : Model -> SavedMed -> Html Msg
savedRow model item =
    li [ class "row" ]
        [ label [ class "lbl grow" ]
            [ text "Name"
            , input
                [ value (Dict.get item.id model.nameDrafts |> Maybe.withDefault item.name)
                , maxlength 60
                , attribute "aria-label" ("Name for " ++ item.name)
                , onInput (DraftName item.id)
                , onBlurCommit (Rename item.id)
                ]
                []
            ]
        , label [ class "lbl grow" ]
            [ text "Usual dose"
            , input
                [ value (Dict.get item.id model.doseDrafts |> Maybe.withDefault item.dose)
                , maxlength 40
                , attribute "aria-label" ("Usual dose for " ++ item.name)
                , onInput (DraftSavedDose item.id)
                , onBlurCommit (SaveDose item.id)
                ]
                []
            ]
        , button [ type_ "button", class "btn btn-ghost", attribute "aria-label" ("Remove " ++ item.name), onClick (RemoveSaved item.id) ] [ text "Remove" ]
        ]


logButton : SavedMed -> Html Msg
logButton item =
    button
        [ type_ "button"
        , class "btn med-log"
        , attribute "aria-label"
            (if item.dose == "" then
                "Log " ++ item.name

             else
                "Log " ++ item.name ++ ", " ++ item.dose
            )
        , onClick (Log item.id)
        ]
        [ span []
            [ span [] [ text item.name ]
            , if item.dose == "" then
                text ""

              else
                span [ class "quiet" ] [ text item.dose ]
            ]
        ]


dayGroup : String -> String -> String -> List MedEntry -> Maybe String -> Maybe String -> Model -> Html Msg
dayGroup headingId title date entries empty testId model =
    section
        (attribute "aria-labelledby" headingId
            :: (case testId of
                    Just id_ ->
                        [ attribute "data-testid" id_ ]

                    Nothing ->
                        []
               )
        )
        [ h3 [ id headingId ] [ text title ]
        , if List.isEmpty entries then
            p [ class "quiet" ] [ text (Maybe.withDefault "" empty) ]

          else
            ul [ class "plain-list" ] (List.map (entryRow date model) entries)
        ]


entryRow : String -> Model -> MedEntry -> Html Msg
entryRow date model entry =
    let
        open =
            model.open == Just entry.id

        noteLabel =
            if entry.note == "" then
                "Add a dose or note for " ++ entry.name ++ " at " ++ entry.time

            else
                "Edit the note for " ++ entry.name ++ " at " ++ entry.time
    in
    li [ class "med-entry", attribute "data-testid" "medication-entry" ]
        [ p []
            [ if entry.time == "" then
                text ""

              else
                Html.time [ attribute "datetime" entry.takenAt, class "quiet" ] [ text entry.time ]
            , text entry.name
            ]
        , if open || entry.dose == "" then
            text ""

          else
            p [ class "quiet" ] [ text entry.dose ]
        , if open || entry.note == "" then
            text ""

          else
            p [] [ text entry.note ]
        , div [ class "row" ]
            [ button
                [ type_ "button"
                , class "btn btn-ghost"
                , attribute "aria-expanded"
                    (if open then
                        "true"

                     else
                        "false"
                    )
                , attribute "aria-label" noteLabel
                , onClick
                    (if open then
                        CloseNote

                     else
                        OpenNote entry
                    )
                ]
                [ text "Note" ]
            , button [ type_ "button", class "btn btn-ghost", attribute "aria-label" ("Remove " ++ entry.name ++ " at " ++ entry.time), onClick (RemoveEntry date entry.id entry.name) ]
                [ text "Remove" ]
            ]
        , if open then
            div [ class "stack narrow", id ("note-" ++ entry.id) ]
                [ label [ class "lbl" ]
                    [ text "Dose"
                    , input [ id ("med-dose-" ++ entry.id), value model.doseDraft, maxlength 40, onInput DraftDose, onCommit (Commit date entry.id) ] []
                    ]
                , label [ class "lbl" ]
                    [ text "Note"
                    , input [ value model.noteDraft, maxlength 140, onInput DraftNote, onCommit (Commit date entry.id) ] []
                    ]
                ]

          else
            text ""
        ]


onBlurCommit : (String -> msg) -> Html.Attribute msg
onBlurCommit tagger =
    Html.Events.on "blur" (Decode.map tagger (Decode.at [ "target", "value" ] Decode.string))


onCommit : msg -> Html.Attribute msg
onCommit msg =
    preventDefaultOn "keydown"
        (Decode.field "key" Decode.string
            |> Decode.andThen
                (\key ->
                    if key == "Enter" || key == "Escape" then
                        Decode.succeed ( msg, True )

                    else
                        Decode.fail "skip"
                )
        )
